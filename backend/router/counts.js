import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth, requireRole } from './auth.js';

const router = Router();
router.use(requireAuth);

const STAFF_ROLES = ['ADMIN', 'WAREHOUSE_MANAGER', 'WAREHOUSE_STAFF'];
const APPROVER_ROLES = ['ADMIN', 'WAREHOUSE_MANAGER'];

// List stock count sessions (blind: hide expectedQty & variance from staff while OPEN)
router.get('/', requireRole(...STAFF_ROLES, 'AUDITOR'), async (req, res) => {
  const counts = await db.orm.public.StockCount
    .include('warehouse')
    .include('createdBy', (u) => u.select('id', 'name', 'role'))
    .include('approvedBy', (u) => u.select('id', 'name', 'role'))
    .include('lines', (l) => l.include('item').include('bin'))
    .orderBy((c) => c.createdAt.desc())
    .all();

  const sanitized = counts.map((count) => {
    const hideExpected = count.status === 'OPEN' && req.user.role === 'WAREHOUSE_STAFF';
    if (!hideExpected) return count;

    return {
      ...count,
      lines: (count.lines || []).map(({ expectedQty, variance, ...rest }) => rest),
    };
  });

  res.json({ counts: sanitized });
});

// Create a new count session and snapshot current balances in the warehouse
router.post('/', requireRole(...STAFF_ROLES), async (req, res) => {
  const { warehouseId, notes } = req.body;
  if (!warehouseId) {
    return res.status(400).json({ message: 'warehouseId is required' });
  }

  try {
    const result = await db.transaction(async (tx) => {
      const warehouse = await tx.orm.public.Warehouse.first({ id: Number(warehouseId) });
      if (!warehouse) throw Object.assign(new Error('Warehouse not found'), { status: 404 });

      const bins = await tx.orm.public.Bin.where({ warehouseId: warehouse.id }).all();
      const binIds = new Set(bins.map((b) => b.id));

      const allBalances = await tx.orm.public.StockBalance.all();
      const whBalances = allBalances.filter((b) => binIds.has(b.binId));

      const count = await tx.orm.public.StockCount.create({
        warehouseId: warehouse.id,
        status: 'OPEN',
        notes: notes || null,
        createdById: req.user.id,
      });

      for (const bal of whBalances) {
        await tx.orm.public.StockCountLine.create({
          stockCountId: count.id,
          itemId: bal.itemId,
          binId: bal.binId,
          batchNumber: bal.batchNumber,
          expectedQty: bal.quantity,
        });
      }

      return count;
    });

    res.status(201).json({ count: result });
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message || 'Could not create stock count' });
  }
});

// Submit physical counted quantities (computes variance)
router.post('/:id/submit', requireRole(...STAFF_ROLES), async (req, res) => {
  const countId = Number(req.params.id);
  const { lines } = req.body;

  if (!Array.isArray(lines) || !lines.length) {
    return res.status(400).json({ message: 'lines array is required' });
  }

  try {
    const updated = await db.transaction(async (tx) => {
      const count = await tx.orm.public.StockCount.first({ id: countId });
      if (!count) throw Object.assign(new Error('Stock count not found'), { status: 404 });
      if (count.status !== 'OPEN') {
        throw Object.assign(new Error('Only OPEN counts can be submitted'), { status: 400 });
      }

      for (const entry of lines) {
        const qty = Number(entry.countedQty);
        if (!Number.isInteger(qty) || qty < 0) {
          throw Object.assign(new Error('countedQty must be a non-negative integer'), { status: 400 });
        }

        const line = await tx.orm.public.StockCountLine.first({
          id: Number(entry.id),
          stockCountId: countId,
        });
        if (!line) continue;

        await tx.orm.public.StockCountLine
          .where({ id: line.id })
          .update({
            countedQty: qty,
            variance: qty - line.expectedQty,
          });
      }

      return tx.orm.public.StockCount
        .where({ id: countId })
        .update({ status: 'SUBMITTED' });
    });

    res.json({ count: updated });
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message || 'Could not submit stock count' });
  }
});

// Approve variances and post ADJUSTMENT_IN / ADJUSTMENT_OUT movements
router.post('/:id/approve', requireRole(...APPROVER_ROLES), async (req, res) => {
  const countId = Number(req.params.id);

  try {
    const updated = await db.transaction(async (tx) => {
      const count = await tx.orm.public.StockCount.first({ id: countId });
      if (!count) throw Object.assign(new Error('Stock count not found'), { status: 404 });
      if (count.status !== 'SUBMITTED') {
        throw Object.assign(new Error('Only SUBMITTED counts can be approved'), { status: 400 });
      }
      if (count.createdById === req.user.id) {
        throw Object.assign(new Error('You cannot approve a count you created'), { status: 403 });
      }

      const lines = await tx.orm.public.StockCountLine.where({ stockCountId: countId }).all();

      for (const line of lines) {
        if (!line.variance || line.variance === 0) continue;

        const balance = await tx.orm.public.StockBalance.first({
          itemId: line.itemId,
          binId: line.binId,
          batchNumber: line.batchNumber,
        });

        const newQty = (balance?.quantity || 0) + line.variance;
        if (newQty < 0) {
          throw Object.assign(new Error('Adjustment would result in negative stock'), { status: 400 });
        }

        if (balance) {
          await tx.orm.public.StockBalance
            .where({ id: balance.id })
            .update({ quantity: newQty });
        } else {
          await tx.orm.public.StockBalance.create({
            itemId: line.itemId,
            binId: line.binId,
            batchNumber: line.batchNumber,
            quantity: newQty,
          });
        }

        await tx.orm.public.StockMovement.create({
          type: line.variance > 0 ? 'ADJUSTMENT_IN' : 'ADJUSTMENT_OUT',
          itemId: line.itemId,
          fromBinId: line.variance < 0 ? line.binId : null,
          toBinId: line.variance > 0 ? line.binId : null,
          quantity: Math.abs(line.variance),
          batchNumber: line.batchNumber || null,
          reference: `COUNT-${countId}`,
          reason: count.notes || 'Approved cycle count variance',
          performedById: req.user.id,
        });
      }

      return tx.orm.public.StockCount
        .where({ id: countId })
        .update({
          status: 'APPROVED',
          approvedById: req.user.id,
          approvedAt: new Date(),
        });
    });

    res.json({ count: updated });
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message || 'Could not approve stock count' });
  }
});

// Reject a submitted stock count (no stock changes)
router.post('/:id/reject', requireRole(...APPROVER_ROLES), async (req, res) => {
  const countId = Number(req.params.id);
  const count = await db.orm.public.StockCount.first({ id: countId });

  if (!count) return res.status(404).json({ message: 'Stock count not found' });
  if (count.status !== 'SUBMITTED') {
    return res.status(400).json({ message: 'Only SUBMITTED counts can be rejected' });
  }

  const updated = await db.orm.public.StockCount
    .where({ id: countId })
    .update({
      status: 'REJECTED',
      approvedById: req.user.id,
      approvedAt: new Date(),
    });

  res.json({ count: updated });
});

export default router;