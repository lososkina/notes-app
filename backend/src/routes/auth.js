import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { config } from '../config.js';
import { prisma } from '../prisma.js';
import { validate } from '../lib/validate.js';
import { serializeUser } from '../lib/serialize.js';
import { requireAuth } from '../middleware/auth.js';
import { conflict, unauthorized, validationError } from '../errors.js';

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

const changePasswordSchema = z.object({
  currentPassword: z.string({ required_error: 'Текущий пароль обязателен' }).min(1, 'Введите текущий пароль'),
  newPassword: z
    .string({ required_error: 'Новый пароль обязателен' })
    .min(8, 'Новый пароль должен быть не короче 8 символов')
    .max(72, 'Пароль должен быть не длиннее 72 символов'),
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

// POST /api/auth/password — смена пароля из профиля.
router.post('/password', requireAuth, async (req, res) => {
  const { currentPassword, newPassword } = validate(changePasswordSchema, req.body ?? {});
  const user = await prisma.user.findUnique({ where: { id: req.user.id } });
  if (!user) throw unauthorized('Пользователь не найден');

  const matches = await bcrypt.compare(currentPassword, user.password);
  if (!matches) {
    throw validationError('Проверьте текущий пароль', { currentPassword: 'Текущий пароль неверен' });
  }
  if (currentPassword === newPassword) {
    throw validationError('Новый пароль совпадает с текущим', { newPassword: 'Придумайте другой пароль' });
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  await prisma.user.update({ where: { id: user.id }, data: { password: passwordHash } });
  res.status(204).end();
});

export default router;
