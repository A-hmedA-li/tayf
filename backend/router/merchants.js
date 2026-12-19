import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth, requireRole } from './auth.js';

const router = Router();
router.use(requireAuth);

// List merchants (internal roles only)
router.get(
  '/',
  requireRole('ADMIN', 'WAREHOUSE_MANAGER', 'WAREHOUSE_STAFF', 'ACCOUNTANT', 'AUDITOR'),
  async (req, res) => {
    const merchants = await db.orm.public.Merchant.all();
    res.json({ merchants });
  }
);

// Create a merchant (Admin / Warehouse Manager only)
router.post('/', requireRole('ADMIN', 'WAREHOUSE_MANAGER'), async (req, res) => {
  const { businessName, contactName, phone, address, userId } = req.body;
  if (!businessName) {
    return res.status(400).json({ message: 'businessName is required' });
  }

  try {
    const merchant = await db.orm.public.Merchant.create({
      businessName,
      contactName: contactName || null,
      phone: phone || null,
      address: address || null,
      userId: userId ? Number(userId) : null,
    });
    res.status(201).json({ merchant });
  } catch {
    res.status(400).json({ message: 'Could not create merchant (check userId uniqueness)' });
  }
});

export default router;