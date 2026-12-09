import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma.js';
import { validate, validateId } from '../lib/validate.js';
import { categoryInclude, serializeCategory } from '../lib/serialize.js';
import { conflict, notFound } from '../errors.js';

const nameSchema = z
  .string({ required_error: 'Название обязательно' })
  .trim()
  .min(1, 'Название обязательно')
  .max(60, 'Название не длиннее 60 символов');

const colorSchema = z
  .string({ required_error: 'Цвет обязателен' })
  .regex(/^#[0-9A-Fa-f]{6}$/, 'Цвет должен быть в формате #RRGGBB');

const createCategorySchema = z.object({ name: nameSchema, color: colorSchema });

const updateCategorySchema = z
  .object({ name: nameSchema.optional(), color: colorSchema.optional() })
  .refine((data) => data.name !== undefined || data.color !== undefined, {
    message: 'Нужно передать название или цвет',
  });

async function findOwnCategory(categoryId, userId) {
  const category = await prisma.category.findFirst({
    where: { id: categoryId, userId },
    include: categoryInclude,
  });
  if (!category) throw notFound('Категория не найдена');
  return category;
}

const router = Router();

// GET /api/categories — категории пользователя со счётчиком неудалённых заметок.
router.get('/', async (req, res) => {
  const categories = await prisma.category.findMany({
    where: { userId: req.user.id },
    include: categoryInclude,
    orderBy: { createdAt: 'asc' },
  });
  res.json(categories.map(serializeCategory));
});

// POST /api/categories
router.post('/', async (req, res) => {
  const { name, color } = validate(createCategorySchema, req.body ?? {});

  const existing = await prisma.category.findFirst({ where: { userId: req.user.id, name } });
  if (existing) throw conflict('Категория с таким названием уже существует', { name: 'Название уже занято' });

  const category = await prisma.category.create({
    data: { name, color, userId: req.user.id },
    include: categoryInclude,
  });
  res.status(201).json(serializeCategory(category));
});

// PATCH /api/categories/:id
router.patch('/:id', async (req, res) => {
  const categoryId = validateId(req.params.id);
  const current = await findOwnCategory(categoryId, req.user.id);
  const data = validate(updateCategorySchema, req.body ?? {});

  if (data.name && data.name !== current.name) {
    const duplicate = await prisma.category.findFirst({
      where: { userId: req.user.id, name: data.name, id: { not: categoryId } },
    });
    if (duplicate) throw conflict('Категория с таким названием уже существует', { name: 'Название уже занято' });
  }

  const category = await prisma.category.update({
    where: { id: categoryId },
    data,
    include: categoryInclude,
  });
  res.json(serializeCategory(category));
});

// DELETE /api/categories/:id — заметки категории остаются без категории (FK ON DELETE SET NULL).
router.delete('/:id', async (req, res) => {
  const categoryId = validateId(req.params.id);
  await findOwnCategory(categoryId, req.user.id);
  await prisma.category.delete({ where: { id: categoryId } });
  res.status(204).end();
});

export default router;
