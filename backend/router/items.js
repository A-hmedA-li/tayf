import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth, requireRole } from './auth.js';

const router = Router();
router.use(requireAuth);

// List items (Merchants only see their own items)
router.get('/', async (req, res) => {
  if (req.user.role === 'MERCHANT') {
    const merchant = await db.orm.public.Merchant.first({ userId: req.user.id });
    if (!merchant) return res.json({ items: [] });

    const items = await db.orm.public.Item.where({ merchantId: merchant.id }).all();
    return res.json({ items });
  }

  const items = await db.orm.public.Item.include('merchant').all();
  res.json({ items });
});

// Find item by barcode (for warehouse scanning)
router.get('/barcode/:barcode', async (req, res) => {
  const item = await db.orm.public.Item.include('merchant').first({
    barcode: req.params.barcode.trim(),
  });

  if (!item) {
    return res.status(404).json({ message: 'Item not found' });
  }

  if (req.user.role === 'MERCHANT' && item.merchant?.userId !== req.user.id) {
    return res.status(403).json({ message: 'Forbidden' });
  }

  res.json({ item });
});

// Create an item (Admin / Warehouse Manager / Merchant for themselves)
router.post('/', requireRole('ADMIN', 'WAREHOUSE_MANAGER', 'MERCHANT'), async (req, res) => {
  const {
    merchantId,
    sku,
    barcode,
    name,
    description,
    category,
    unit = 'piece',
    trackingLevel = 'SKU',
    requiresExpiry = false,
    referencePrice,
    costPrice,
  } = req.body;

  if (!sku || !barcode || !name) {
    return res.status(400).json({ message: 'sku, barcode, and name are required' });
  }

  let resolvedMerchantId = merchantId ? Number(merchantId) : null;
  if (req.user.role === 'MERCHANT') {
    const merchant = await db.orm.public.Merchant.first({ userId: req.user.id });
    if (!merchant) {
      return res.status(400).json({ message: 'No merchant profile linked to this account' });
    }
    resolvedMerchantId = merchant.id;
  }

  if (!resolvedMerchantId) {
    return res.status(400).json({ message: 'merchantId is required' });
  }

  try {
    const item = await db.orm.public.Item.create({
      merchantId: resolvedMerchantId,
      sku: sku.trim().toUpperCase(),
      barcode: barcode.trim(),
      name,
      description: description || null,
      category: category || null,
      unit,
      trackingLevel,
      requiresExpiry: Boolean(requiresExpiry),
      referencePrice: referencePrice ?? null,
      costPrice: costPrice ?? null,
    });
    res.status(201).json({ item });
  } catch {
    res.status(400).json({ message: 'SKU or barcode already exists or invalid data' });
  }
});

export default router;