import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth, requireRole } from './auth.js';

const router = Router();
router.use(requireAuth);

// List all warehouses (with their bins)
router.get('/', async (req, res) => {
  const warehouses = await db.orm.public.Warehouse.include('bins').all();
  res.json({ warehouses });
});

// Create a warehouse (Admin / Warehouse Manager only)
router.post('/', requireRole('ADMIN', 'WAREHOUSE_MANAGER'), async (req, res) => {
  const { name, code, address } = req.body;
  if (!name || !code) {
    return res.status(400).json({ message: 'name and code are required' });
  }

  try {
    const warehouse = await db.orm.public.Warehouse.create({
      name,
      code: code.trim().toUpperCase(),
      address: address || null,
    });
    res.status(201).json({ warehouse });
  } catch {
    res.status(400).json({ message: 'Warehouse code already exists or invalid data' });
  }
});

// List bins in a specific warehouse
router.get('/:warehouseId/bins', async (req, res) => {
  const warehouseId = Number(req.params.warehouseId);
  const bins = await db.orm.public.Bin.where({ warehouseId }).all();
  res.json({ bins });
});

// Create a bin inside a warehouse (Admin / Warehouse Manager only)
router.post('/:warehouseId/bins', requireRole('ADMIN', 'WAREHOUSE_MANAGER'), async (req, res) => {
  const warehouseId = Number(req.params.warehouseId);
  const { zone, aisle, shelf, binLabel, type = 'AVAILABLE', code } = req.body;

  if (!zone || !aisle || !shelf || !binLabel) {
    return res.status(400).json({ message: 'zone, aisle, shelf, and binLabel are required' });
  }

  const warehouse = await db.orm.public.Warehouse.first({ id: warehouseId });
  if (!warehouse) {
    return res.status(404).json({ message: 'Warehouse not found' });
  }

  const generatedCode = (code || `${warehouse.code}-${zone}-${aisle}-${shelf}-${binLabel}`)
    .trim()
    .toUpperCase();

  try {
    const bin = await db.orm.public.Bin.create({
      warehouseId,
      code: generatedCode,
      zone: zone.trim().toUpperCase(),
      aisle: aisle.trim().toUpperCase(),
      shelf: shelf.trim().toUpperCase(),
      binLabel: binLabel.trim().toUpperCase(),
      type,
    });
    res.status(201).json({ bin });
  } catch {
    res.status(400).json({ message: 'Bin code already exists or invalid data' });
  }
});

export default router;