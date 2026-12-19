import bcrypt from 'bcryptjs';
import { db } from './db.js';

const passwordHash = await bcrypt.hash('123!', 10);

await db.orm.public.User.create({
  name: 'Admin',
  email: 'admin@tayf.com',
  passwordHash,
  role: 'ADMIN',
});

console.log('Admin account created');
await db.close();