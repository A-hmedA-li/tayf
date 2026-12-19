import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth, requireRole } from './auth.js';

const router = Router();
router.use(requireAuth);

const STAFF_ROLES = ['ADMIN', 'WAREHOUSE_MANAGER', 'WAREHOUSE_STAFF'];

async function getMerchantIdForUser(userId) {
  const merchant = await db.orm.public.Merchant.first({ userId });
  return merchant ? merchant.id : null;
}

// Helper for the handover dropdown
router.get('/couriers', requireRole(...STAFF_ROLES), async (req, res) => {
  const couriers = await db.orm.public.User
    .select('id', 'name', 'email')
    .where({ role: 'COURIER', isActive: true })
    .all();
  res.json({ couriers });
});

// List orders (scoped by role)
router.get('/', async (req, res) => {
  const orders = await db.orm.public.Order
    .include('merchant')
    .include('courier', (u) => u.select('id', 'name', 'email'))
    .include('lines', (l) => l.include('item'))
    .orderBy((o) => o.createdAt.desc())
    .all();

  if (req.user.role === 'MERCHANT') {
    const merchantId = await getMerchantIdForUser(req.user.id);
    if (!merchantId) return res.json({ orders: [] });
    return res.json({ orders: orders.filter((o) => o.merchantId === merchantId) });
  }

  if (req.user.role === 'COURIER') {
    return res.json({ orders: orders.filter((o) => o.courierId === req.user.id) });
  }

  res.json({ orders });
});

// Create a NEW order
router.post('/', requireRole('ADMIN', 'WAREHOUSE_MANAGER', 'MERCHANT'), async (req, res) => {
  const { merchantId, customerName, customerPhone, deliveryAddress, codAmount = 0, lines } = req.body;

  if (!customerName || !customerPhone || !deliveryAddress || !Array.isArray(lines) || !lines.length) {
    return res.status(400).json({
      message: 'customerName, customerPhone, deliveryAddress, and at least one line are required',
    });
  }

  let resolvedMerchantId = merchantId ? Number(merchantId) : null;
  if (req.user.role === 'MERCHANT') {
    resolvedMerchantId = await getMerchantIdForUser(req.user.id);
    if (!resolvedMerchantId) {
      return res.status(400).json({ message: 'No merchant profile linked to this account' });
    }
  }
  if (!resolvedMerchantId) {
    return res.status(400).json({ message: 'merchantId is required' });
  }

  try {
    const order = await db.transaction(async (tx) => {
      const orderNumber = `ORD-${Date.now().toString().slice(-8)}`;
      const created = await tx.orm.public.Order.create({
        orderNumber,
        merchantId: resolvedMerchantId,
        customerName,
        customerPhone,
        deliveryAddress,
        codAmount: Number(codAmount) || 0,
        status: 'NEW',
      });

      for (const line of lines) {
        const qty = Number(line.quantity);
        if (!line.itemId || !Number.isInteger(qty) || qty <= 0) {
          throw Object.assign(new Error('Each line needs itemId and positive integer quantity'), { status: 400 });
        }
        await tx.orm.public.OrderItem.create({
          orderId: created.id,
          itemId: Number(line.itemId),
          quantity: qty,
        });
      }

      return created;
    });

    res.status(201).json({ order });
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message || 'Could not create order' });
  }
});

// NEW -> RESERVED (locks stock in AVAILABLE bins so it cannot be double-sold)
router.post('/:id/reserve', requireRole(...STAFF_ROLES), async (req, res) => {
  const orderId = Number(req.params.id);

  try {
    const updated = await db.transaction(async (tx) => {
      const order = await tx.orm.public.Order.include('lines').first({ id: orderId });
      if (!order) throw Object.assign(new Error('Order not found'), { status: 404 });
      if (order.status !== 'NEW') {
        throw Object.assign(new Error('Only NEW orders can be reserved'), { status: 400 });
      }

      const bins = await tx.orm.public.Bin.where({ type: 'AVAILABLE' }).all();
      const availableBinIds = new Set(bins.map((b) => b.id));
      const allBalances = await tx.orm.public.StockBalance.all();

      for (const line of order.lines || []) {
        let remaining = line.quantity;
        const candidates = allBalances.filter(
          (b) => b.itemId === line.itemId && availableBinIds.has(b.binId) && b.quantity - b.reservedQty > 0
        );

        const totalAvailable = candidates.reduce((sum, b) => sum + (b.quantity - b.reservedQty), 0);
        if (totalAvailable < remaining) {
          throw Object.assign(
            new Error(`Insufficient available stock for item #${line.itemId}`),
            { status: 400 }
          );
        }

        for (const bal of candidates) {
          if (remaining === 0) break;
          const take = Math.min(remaining, bal.quantity - bal.reservedQty);
          await tx.orm.public.StockBalance
            .where({ id: bal.id })
            .update({ reservedQty: bal.reservedQty + take });
          bal.reservedQty += take;
          remaining -= take;
        }
      }

      return tx.orm.public.Order
        .where({ id: orderId })
        .update({ status: 'RESERVED', reservedAt: new Date() });
    });

    res.json({ order: updated });
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message || 'Could not reserve order' });
  }
});

// RESERVED -> READY (deducts stock, logs PICK movements, assigns parcelCode)
router.post('/:id/pack', requireRole(...STAFF_ROLES), async (req, res) => {
  const orderId = Number(req.params.id);

  try {
    const updated = await db.transaction(async (tx) => {
      const order = await tx.orm.public.Order.include('lines').first({ id: orderId });
      if (!order) throw Object.assign(new Error('Order not found'), { status: 404 });
      if (order.status !== 'RESERVED') {
        throw Object.assign(new Error('Only RESERVED orders can be packed'), { status: 400 });
      }

      const bins = await tx.orm.public.Bin.where({ type: 'AVAILABLE' }).all();
      const availableBinIds = new Set(bins.map((b) => b.id));
      const allBalances = await tx.orm.public.StockBalance.all();

      for (const line of order.lines || []) {
        let remaining = line.quantity;
        const candidates = allBalances.filter(
          (b) => b.itemId === line.itemId && availableBinIds.has(b.binId) && b.reservedQty > 0
        );

        for (const bal of candidates) {
          if (remaining === 0) break;
          const take = Math.min(remaining, bal.reservedQty);
          await tx.orm.public.StockBalance
            .where({ id: bal.id })
            .update({
              quantity: bal.quantity - take,
              reservedQty: bal.reservedQty - take,
            });
          await tx.orm.public.StockMovement.create({
            type: 'PICK',
            itemId: line.itemId,
            fromBinId: bal.binId,
            toBinId: null,
            quantity: take,
            batchNumber: bal.batchNumber || null,
            reference: order.orderNumber,
            reason: 'Order picked and packed',
            performedById: req.user.id,
          });
          bal.reservedQty -= take;
          bal.quantity -= take;
          remaining -= take;
        }
      }

      const parcelCode = `PCL-${String(order.id).padStart(6, '0')}`;
      return tx.orm.public.Order
        .where({ id: orderId })
        .update({ status: 'READY', parcelCode, packedAt: new Date() });
    });

    res.json({ order: updated });
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message || 'Could not pack order' });
  }
});

// READY -> WITH_COURIER (handover custody to courier)
router.post('/:id/handover', requireRole(...STAFF_ROLES), async (req, res) => {
  const orderId = Number(req.params.id);
  const { courierId } = req.body;
  if (!courierId) return res.status(400).json({ message: 'courierId is required' });

  const order = await db.orm.public.Order.first({ id: orderId });
  if (!order) return res.status(404).json({ message: 'Order not found' });
  if (order.status !== 'READY') {
    return res.status(400).json({ message: 'Only READY orders can be handed to a courier' });
  }

  const courier = await db.orm.public.User.first({ id: Number(courierId), role: 'COURIER' });
  if (!courier) return res.status(404).json({ message: 'Courier not found' });

  const updated = await db.orm.public.Order
    .where({ id: orderId })
    .update({ status: 'WITH_COURIER', courierId: courier.id, handedOverAt: new Date() });

  res.json({ order: updated });
});

// WITH_COURIER -> DELIVERED
router.post('/:id/deliver', requireRole('ADMIN', 'WAREHOUSE_MANAGER', 'COURIER'), async (req, res) => {
  const orderId = Number(req.params.id);
  const { deliveryProof } = req.body;

  try {
    const updated = await db.transaction(async (tx) => {
      const order = await tx.orm.public.Order.first({ id: orderId });
      if (!order) throw Object.assign(new Error('Order not found'), { status: 404 });
      if (order.status !== 'WITH_COURIER') {
        throw Object.assign(new Error('Only WITH_COURIER orders can be marked delivered'), { status: 400 });
      }
      if (req.user.role === 'COURIER' && order.courierId !== req.user.id) {
        throw Object.assign(new Error('Forbidden'), { status: 403 });
      }

      const delivered = await tx.orm.public.Order
        .where({ id: orderId })
        .update({ status: 'DELIVERED', deliveryProof: deliveryProof || null, deliveredAt: new Date() });

      if (order.codAmount > 0 && order.courierId) {
        await tx.orm.public.CodRecord.create({
          orderId: order.id,
          courierId: order.courierId,
          amount: order.codAmount,
          status: 'COLLECTED',
        });
      }

      return delivered;
    });

    res.json({ order: updated });
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message || 'Could not mark order delivered' });
  }
});

// WITH_COURIER -> FAILED
router.post('/:id/fail', requireRole('ADMIN', 'WAREHOUSE_MANAGER', 'COURIER'), async (req, res) => {
  const orderId = Number(req.params.id);
  const { failureReason } = req.body;
  if (!failureReason) return res.status(400).json({ message: 'failureReason is required' });

  const order = await db.orm.public.Order.first({ id: orderId });
  if (!order) return res.status(404).json({ message: 'Order not found' });
  if (order.status !== 'WITH_COURIER') {
    return res.status(400).json({ message: 'Only WITH_COURIER orders can be marked failed' });
  }
  if (req.user.role === 'COURIER' && order.courierId !== req.user.id) {
    return res.status(403).json({ message: 'Forbidden' });
  }

  const updated = await db.orm.public.Order
    .where({ id: orderId })
    .update({ status: 'FAILED', failureReason });

  res.json({ order: updated });
});

// FAILED -> RETURNED (places returned goods into a HOLD_INSPECTION bin first)
router.post('/:id/return', requireRole(...STAFF_ROLES), async (req, res) => {
  const orderId = Number(req.params.id);
  const { toBinId } = req.body;
  if (!toBinId) return res.status(400).json({ message: 'toBinId (inspection bin) is required' });

  try {
    const updated = await db.transaction(async (tx) => {
      const order = await tx.orm.public.Order.include('lines').first({ id: orderId });
      if (!order) throw Object.assign(new Error('Order not found'), { status: 404 });
      if (order.status !== 'FAILED') {
        throw Object.assign(new Error('Only FAILED orders can be returned'), { status: 400 });
      }

      const bin = await tx.orm.public.Bin.first({ id: Number(toBinId) });
      if (!bin) throw Object.assign(new Error('Destination bin not found'), { status: 404 });

      for (const line of order.lines || []) {
        const existing = await tx.orm.public.StockBalance.first({
          itemId: line.itemId,
          binId: bin.id,
          batchNumber: '',
        });

        if (existing) {
          await tx.orm.public.StockBalance
            .where({ id: existing.id })
            .update({ quantity: existing.quantity + line.quantity });
        } else {
          await tx.orm.public.StockBalance.create({
            itemId: line.itemId,
            binId: bin.id,
            batchNumber: '',
            quantity: line.quantity,
          });
        }

        await tx.orm.public.StockMovement.create({
          type: 'RETURN',
          itemId: line.itemId,
          fromBinId: null,
          toBinId: bin.id,
          quantity: line.quantity,
          reference: order.orderNumber,
          reason: order.failureReason || 'Returned parcel awaiting inspection',
          performedById: req.user.id,
        });
      }

      return tx.orm.public.Order
        .where({ id: orderId })
        .update({ status: 'RETURNED' });
    });

    res.json({ order: updated });
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message || 'Could not process return' });
  }
});

export default router;