import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db } from '../db.js';

const router = Router();

export async function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ authenticated: false, message: 'No token provided' });
  }

  try {
    const token = header.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await db.orm.public.User
      .select('id', 'role', 'isActive')
      .first({ id: decoded.id });

    if (!user || !user.isActive) {
      return res.status(401).json({ authenticated: false, message: 'Account inactive or not found' });
    }

    req.user = { id: user.id, role: user.role };
    next();
  } catch {
    return res.status(401).json({ authenticated: false, message: 'Invalid or expired token' });
  }
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Forbidden: insufficient role' });
    }
    next();
  };
}

// Create a new user (ADMIN only)
router.post('/register', requireAuth, requireRole('ADMIN'), async (req, res) => {
  const { name, email, password, role } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ message: 'Name, email, and password are required' });
  }

  const passwordHash = await bcrypt.hash(password, 10);

  try {
    const user = await db.orm.public.User
      .select('id', 'name', 'email', 'role')
      .create({ name, email, passwordHash, role });

    res.status(201).json({ user });
  } catch {
    res.status(400).json({ message: 'Email already exists or invalid data' });
  }
});

router.get('/users', requireAuth, requireRole('ADMIN'), async (req, res) => {
  const users = await db.orm.public.User
    .select('id', 'name', 'email', 'role', 'isActive', 'createdAt')
    .orderBy((u) => u.createdAt.desc())
    .all();
  res.json({ users });
});

// Activate / deactivate a user (ADMIN only)
router.patch('/users/:id/active', requireAuth, requireRole('ADMIN'), async (req, res) => {
  const userId = Number(req.params.id);
  const { isActive } = req.body;
  if (typeof isActive !== 'boolean') {
    return res.status(400).json({ message: 'isActive boolean is required' });
  }

  const updated = await db.orm.public.User
    .where({ id: userId })
    .update({ isActive });

  if (!updated) return res.status(404).json({ message: 'User not found' });
  res.json({ user: { id: updated.id, name: updated.name, email: updated.email, role: updated.role, isActive: updated.isActive } });
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  const user = await db.orm.public.User.first({ email });

  if (!user || !user.isActive) {
    return res.status(401).json({ message: 'Invalid credentials' });
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    return res.status(401).json({ message: 'Invalid credentials' });
  }

  const token = jwt.sign(
    { id: user.id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );

  res.json({
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  });
});

router.get('/me', requireAuth, async (req, res) => {
  const user = await db.orm.public.User
    .select('id', 'name', 'email', 'role')
    .first({ id: req.user.id });

  if (!user) {
    return res.status(401).json({ authenticated: false });
  }

  res.json({ authenticated: true, user });
});

export default router;