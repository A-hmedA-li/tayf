import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth, requireRole } from './auth.js';

const router = Router();
router.use(requireAuth);

const STAFF_ROLES = ['ADMIN', 'WAREHOUSE_MANAGER', 'WAREHOUSE_STAFF'];

// Helper to resolve a merchant profile when the logged-in user is a MERCHANT
async function getMerchantIdForUser(userId) {
  const merchant = await db.orm.public.Merchant.first({ userId });
  return merchant ? merchant.id : null;
}

// List live stock balances (Merchants only see their own items)
router.get('/balances', async (req, res) => {
  const balances = await db.orm.public.StockBalance
    .include('item')
    .include('bin')
    .all();

  if (req.user.role === 'MERCHANT') {
    const merchantId = await getMerchantIdForUser(req.user.id);
    if (!merchantId) return res.json({ balances: [] });
    return res.json({
      balances: balances.filter((b) => b.item?.merchantId === merchantId),
    });
  }

  res.json({ balances });
});

// List immutable stock movement history (Merchants only see their own items)
router.get('/movements', async (req, res) => {
  const movements = await db.orm.public.StockMovement
    .include('item')
    .include('fromBin')
    .include('toBin')
    .include('performedBy', (u) => u.select('id', 'name', 'role'))
    .orderBy((m) => m.createdAt.desc())
    .all();

  if (req.user.role === 'MERCHANT') {
    const merchantId = await getMerchantIdForUser(req.user.id);
    if (!merchantId) return res.json({ movements: [] });
    return res.json({
      movements: movements.filter((m) => m.item?.merchantId === merchantId),
    });
  }

  res.json({ movements });
});

// Receive goods into a bin
router.post('/receive', requireRole(...STAFF_ROLES), async (req, res) => {
  const { itemId, toBinId, quantity, batchNumber = '', expiryDate, serialNumber, reference, reason } = req.body;
  const qty = Number(quantity);

  if (!itemId || !toBinId || !Number.isInteger(qty) || qty <= 0) {
    return res.status(400).json({ message: 'itemId, toBinId, and a positive integer quantity are required' });
  }

  const normalizedBatch = (batchNumber || '').trim();

  try {
    const result = await db.transaction(async (tx) => {
      const item = await tx.orm.public.Item.first({ id: Number(itemId) });
      if (!item) throw Object.assign(new Error('Item not found'), { status: 404 });

      const bin = await tx.orm.public.Bin.first({ id: Number(toBinId) });
      if (!bin) throw Object.assign(new Error('Destination bin not found'), { status: 404 });

      const existing = await tx.orm.public.StockBalance.first({
        itemId: item.id,
        binId: bin.id,
        batchNumber: normalizedBatch,
      });

      const balance = existing
        ? await tx.orm.public.StockBalance
            .where({ id: existing.id })
            .update({ quantity: existing.quantity + qty })
        : await tx.orm.public.StockBalance.create({
            itemId: item.id,
            binId: bin.id,
            batchNumber: normalizedBatch,
            expiryDate: expiryDate ? new Date(expiryDate) : null,
            quantity: qty,
          });

      const movement = await tx.orm.public.StockMovement.create({
        type: 'RECEIVE',
        itemId: item.id,
        fromBinId: null,
        toBinId: bin.id,
        quantity: qty,
        batchNumber: normalizedBatch || null,
        serialNumber: serialNumber || null,
        reference: reference || null,
        reason: reason || null,
        performedById: req.user.id,
      });

      return { balance, movement };
    });

    res.status(201).json(result);
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message || 'Could not receive stock' });
  }
});

// Transfer goods between two bins inside the warehouse
router.post('/transfer', requireRole(...STAFF_ROLES), async (req, res) => {
  const { itemId, fromBinId, toBinId, quantity, batchNumber = '', serialNumber, reference, reason } = req.body;
  const qty = Number(quantity);

  if (!itemId || !fromBinId || !toBinId || !Number.isInteger(qty) || qty <= 0) {
    return res.status(400).json({ message: 'itemId, fromBinId, toBinId, and a positive integer quantity are required' });
  }

  if (Number(fromBinId) === Number(toBinId)) {
    return res.status(400).json({ message: 'fromBinId and toBinId must be different' });
  }

  const normalizedBatch = (batchNumber || '').trim();

  try {
    const result = await db.transaction(async (tx) => {
      const source = await tx.orm.public.StockBalance.first({
        itemId: Number(itemId),
        binId: Number(fromBinId),
        batchNumber: normalizedBatch,
      });

      if (!source || source.quantity < qty) {
        throw Object.assign(new Error('Insufficient stock in source bin'), { status: 400 });
      }

      const destBin = await tx.orm.public.Bin.first({ id: Number(toBinId) });
      if (!destBin) {
        throw Object.assign(new Error('Destination bin not found'), { status: 404 });
      }

      const updatedSource = await tx.orm.public.StockBalance
        .where({ id: source.id })
        .update({ quantity: source.quantity - qty });

      const dest = await tx.orm.public.StockBalance.first({
        itemId: Number(itemId),
        binId: destBin.id,
        batchNumber: normalizedBatch,
      });

      const updatedDest = dest
        ? await tx.orm.public.StockBalance
            .where({ id: dest.id })
            .update({ quantity: dest.quantity + qty })
        : await tx.orm.public.StockBalance.create({
            itemId: Number(itemId),
            binId: destBin.id,
            batchNumber: normalizedBatch,
            expiryDate: source.expiryDate,
            quantity: qty,
          });

      const movement = await tx.orm.public.StockMovement.create({
        type: 'TRANSFER',
        itemId: Number(itemId),
        fromBinId: Number(fromBinId),
        toBinId: destBin.id,
        quantity: qty,
        batchNumber: normalizedBatch || null,
        serialNumber: serialNumber || null,
        reference: reference || null,
        reason: reason || null,
        performedById: req.user.id,
      });

      return { source: updatedSource, destination: updatedDest, movement };
    });

    res.status(201).json(result);
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message || 'Could not transfer stock' });
  }
});



export default router;