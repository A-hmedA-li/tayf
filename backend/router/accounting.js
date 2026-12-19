import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth, requireRole } from './auth.js';

const router = Router();
router.use(requireAuth);

const FINANCE_READ_ROLES = ['ADMIN', 'ACCOUNTANT', 'AUDITOR'];
const FINANCE_WRITE_ROLES = ['ADMIN', 'ACCOUNTANT'];
const DEBIT_TYPES = ['STORAGE_FEE', 'HANDLING_FEE', 'DELIVERY_FEE', 'COMMISSION', 'PAYOUT'];

async function getMerchantIdForUser(userId) {
  const merchant = await db.orm.public.Merchant.first({ userId });
  return merchant ? merchant.id : null;
}

// List COD custody records (Couriers see only their own)
router.get('/cod', requireRole(...FINANCE_READ_ROLES, 'COURIER'), async (req, res) => {
  const records = await db.orm.public.CodRecord
    .include('order')
    .include('courier', (u) => u.select('id', 'name', 'email'))
    .include('settledBy', (u) => u.select('id', 'name', 'role'))
    .orderBy((r) => r.collectedAt.desc())
    .all();

  if (req.user.role === 'COURIER') {
    return res.json({ records: records.filter((r) => r.courierId === req.user.id) });
  }

  res.json({ records });
});

// Settle cash from courier to treasury AND credit merchant ledger
router.post('/cod/:id/settle', requireRole(...FINANCE_WRITE_ROLES), async (req, res) => {
  const codId = Number(req.params.id);
  const { notes } = req.body;

  try {
    const result = await db.transaction(async (tx) => {
      const record = await tx.orm.public.CodRecord.include('order').first({ id: codId });
      if (!record) throw Object.assign(new Error('COD record not found'), { status: 404 });
      if (record.status !== 'COLLECTED') {
        throw Object.assign(new Error('COD record is already settled'), { status: 400 });
      }

      const settled = await tx.orm.public.CodRecord
        .where({ id: codId })
        .update({
          status: 'SETTLED',
          settledById: req.user.id,
          settledAt: new Date(),
          notes: notes || null,
        });

      const ledgerEntry = await tx.orm.public.MerchantLedgerEntry.create({
        merchantId: record.order.merchantId,
        orderId: record.orderId,
        type: 'COD_CREDIT',
        amount: Math.abs(record.amount),
        description: `COD settled for ${record.order.orderNumber}`,
        createdById: req.user.id,
      });

      return { record: settled, ledgerEntry };
    });

    res.json(result);
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message || 'Could not settle COD' });
  }
});

// List merchant ledger entries + balance summary (Merchants see only their own)
router.get('/ledger', requireRole(...FINANCE_READ_ROLES, 'MERCHANT'), async (req, res) => {
  let entries = await db.orm.public.MerchantLedgerEntry
    .include('merchant')
    .include('order')
    .include('createdBy', (u) => u.select('id', 'name', 'role'))
    .orderBy((e) => e.createdAt.desc())
    .all();

  if (req.user.role === 'MERCHANT') {
    const merchantId = await getMerchantIdForUser(req.user.id);
    if (!merchantId) return res.json({ entries: [], balances: [] });
    entries = entries.filter((e) => e.merchantId === merchantId);
  }

  const balanceMap = new Map();
  for (const e of entries) {
    const current = balanceMap.get(e.merchantId) || {
      merchantId: e.merchantId,
      businessName: e.merchant?.businessName || `#${e.merchantId}`,
      balance: 0,
    };
    current.balance += Number(e.amount) || 0;
    balanceMap.set(e.merchantId, current);
  }

  res.json({ entries, balances: Array.from(balanceMap.values()) });
});

// Record an operating fee, adjustment, or payout for a merchant
router.post('/ledger', requireRole(...FINANCE_WRITE_ROLES), async (req, res) => {
  const { merchantId, orderId, type, amount, description } = req.body;
  const rawAmount = Number(amount);

  if (!merchantId || !type || !Number.isFinite(rawAmount) || rawAmount === 0 || !description) {
    return res.status(400).json({
      message: 'merchantId, type, non-zero amount, and description are required',
    });
  }

  // Fees and payouts are always stored as negative debits against the merchant balance
  const signedAmount = DEBIT_TYPES.includes(type) ? -Math.abs(rawAmount) : rawAmount;

  try {
    const entry = await db.orm.public.MerchantLedgerEntry.create({
      merchantId: Number(merchantId),
      orderId: orderId ? Number(orderId) : null,
      type,
      amount: signedAmount,
      description,
      createdById: req.user.id,
    });
    res.status(201).json({ entry });
  } catch {
    res.status(400).json({ message: 'Could not create ledger entry' });
  }
});

export default router;