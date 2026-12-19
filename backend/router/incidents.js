import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth, requireRole } from './auth.js';

const router = Router();
router.use(requireAuth);

const ALLOWED_TRANSITIONS = {
  NEW: ['UNDER_REVIEW'],
  UNDER_REVIEW: ['RESOLVED'],
  RESOLVED: ['CLOSED'],
  CLOSED: [],
};

// List incidents
router.get(
  '/',
  requireRole('ADMIN', 'WAREHOUSE_MANAGER', 'WAREHOUSE_STAFF', 'AUDITOR'),
  async (req, res) => {
    const incidents = await db.orm.public.Incident
      .include('item')
      .include('bin')
      .include('reportedBy', (u) => u.select('id', 'name', 'role'))
      .include('closedBy', (u) => u.select('id', 'name', 'role'))
      .orderBy((i) => i.createdAt.desc())
      .all();

    res.json({ incidents });
  }
);

// Report a new incident
router.post(
  '/',
  requireRole('ADMIN', 'WAREHOUSE_MANAGER', 'WAREHOUSE_STAFF'),
  async (req, res) => {
    const { type, itemId, binId, quantity, estimatedValue, description } = req.body;
    const qty = Number(quantity);

    if (!type || !itemId || !Number.isInteger(qty) || qty <= 0 || !description) {
      return res.status(400).json({
        message: 'type, itemId, positive integer quantity, and description are required',
      });
    }

    try {
      const incident = await db.orm.public.Incident.create({
        type,
        status: 'NEW',
        itemId: Number(itemId),
        binId: binId ? Number(binId) : null,
        quantity: qty,
        estimatedValue: estimatedValue ?? null,
        description,
        reportedById: req.user.id,
      });

      res.status(201).json({ incident });
    } catch {
      res.status(400).json({ message: 'Could not create incident' });
    }
  }
);

// Advance incident status (cannot close without a resolution note)
router.patch(
  '/:id/status',
  requireRole('ADMIN', 'WAREHOUSE_MANAGER'),
  async (req, res) => {
    const incidentId = Number(req.params.id);
    const { status, resolution } = req.body;

    const incident = await db.orm.public.Incident.first({ id: incidentId });
    if (!incident) {
      return res.status(404).json({ message: 'Incident not found' });
    }

    const allowed = ALLOWED_TRANSITIONS[incident.status] || [];
    if (!allowed.includes(status)) {
      return res.status(400).json({
        message: `Cannot move incident from ${incident.status} to ${status}`,
      });
    }

    if (status === 'CLOSED' && !resolution && !incident.resolution) {
      return res.status(400).json({
        message: 'A resolution note is required before closing an incident',
      });
    }

    const data = { status };
    if (resolution !== undefined) data.resolution = resolution;
    if (status === 'CLOSED') {
      data.closedById = req.user.id;
      data.closedAt = new Date();
    }

    const updated = await db.orm.public.Incident
      .where({ id: incidentId })
      .update(data);

    res.json({ incident: updated });
  }
);

export default router;