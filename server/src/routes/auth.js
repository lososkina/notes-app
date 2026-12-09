import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { config } from '../config.js';
import { prisma } from '../prisma.js';
import { validate } from '../lib/validate.js';
import { serializeUser } from '../lib/serialize.js';
import { requireAuth } from '../middleware/auth.js';
import { conflict, unauthorized } from '../errors.js';

const registerSchema = z.object({
  email: z
    .string({ required_error: 'E-mail обязателен' })
    .trim()
    .toLowerCase()
    .email('Некорректный e-mail'),
  password: z
    .string({ required_error: 'Пароль обязателен' })
    .min(8, 'Пароль должен быть не короче 8 символов')
    .max(72, 'Пароль должен быть не длиннее 72 символов'),
  name: z
    .string({ required_error: 'Имя обязательно' })
    .trim()
    .min(2, 'Имя должно быть не короче 2 символов')
    .max(80, 'Имя должно быть не длиннее 80 символов'),
});

const loginSchema = z.object({
  email: z
    .string({ required_error: 'E-mail обязателен' })
    .trim()
    .toLowerCase()
    .email('Некорректный e-mail'),
  password: z.string({ required_error: 'Пароль обязателен' }).min(1, 'Пароль обязателен'),
});

function signToken(user) {
  return jwt.sign({ sub: user.id, email: user.email }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

const router = Router();

// POST /api/auth/register
router.post('/register', async (req, res) => {
  const { email, password, name } = validate(registerSchema, req.body ?? {});

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw conflict('Пользователь с таким e-mail уже зарегистрирован', { email: 'E-mail уже занят' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({ data: { email, password: passwordHash, name } });

  res.status(200).json({ user: serializeUser(user), token: signToken(user) });
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { email, password } = validate(loginSchema, req.body ?? {});

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw unauthorized('Неверный e-mail или пароль');

  const passwordMatches = await bcrypt.compare(password, user.password);
  if (!passwordMatches) throw unauthorized('Неверный e-mail или пароль');

  res.status(200).json({ user: serializeUser(user), token: signToken(user) });
});

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
  res.json({ user: serializeUser(req.user) });
});

export default router;
