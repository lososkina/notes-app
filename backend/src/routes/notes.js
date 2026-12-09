import { Router } from 'express';
import { z } from 'zod';
import { sanitizeHtml } from '../lib/sanitize.js';
import { prisma } from '../prisma.js';
import { validate, validateId } from '../lib/validate.js';
import { serializeNote, noteInclude } from '../lib/serialize.js';
import { normalizeTags } from '../lib/tags.js';
import { findNoteIdsByQuery } from '../lib/search.js';
import { notFound, validationError } from '../errors.js';

const titleSchema = z
  .string({ required_error: 'Заголовок обязателен' })
  .trim()
  .min(1, 'Заголовок обязателен')
  .max(120, 'Заголовок не длиннее 120 символов');

// null от клиента трактуется как пустой текст заметки.
const bodySchema = z.preprocess(
  (value) => (value === null ? '' : value),
  z.string().max(20000, 'Текст заметки не длиннее 20000 символов'),
);

// Пустая строка от клиента трактуется как «без категории».
const categoryIdSchema = z.preprocess(
  (value) => (value === '' ? null : value),
  z.string().uuid('Некорректный идентификатор категории').nullable(),
);

const tagsSchema = z.array(z.string(), { invalid_type_error: 'Теги должны быть массивом строк' });

const createNoteSchema = z.object({
  title: titleSchema,
  body: bodySchema.optional(),
  categoryId: categoryIdSchema.optional(),
  tags: tagsSchema.optional(),
  pinned: z.boolean({ invalid_type_error: 'Флаг закрепления должен быть true или false' }).optional(),
});

const updateNoteSchema = z.object({
  title: titleSchema.optional(),
  body: bodySchema.optional(),
  categoryId: categoryIdSchema.optional(),
  tags: tagsSchema.optional(),
  pinned: z.boolean({ invalid_type_error: 'Флаг закрепления должен быть true или false' }).optional(),
});

// ?pinned=1|true|0|false и ?trash=1|true|0|false
const booleanQueryParam = z.preprocess((value) => {
  if (value === undefined || value === null || value === '') return undefined;
  const text = String(value).toLowerCase();
  if (['1', 'true', 'yes'].includes(text)) return true;
  if (['0', 'false', 'no'].includes(text)) return false;
  return value;
}, z.boolean({ invalid_type_error: 'Ожидается 0 или 1' }).optional());

const listQuerySchema = z.object({
  categoryId: z
    .preprocess((value) => (value === '' ? undefined : value), z.string().uuid('Некорректный идентификатор категории').optional()),
  q: z.preprocess((value) => (value === '' ? undefined : value), z.string().max(200).optional()),
  pinned: booleanQueryParam,
  trash: booleanQueryParam,
});

async function ensureCategoryExists(categoryId, userId) {
  if (categoryId === null) return null;
  const category = await prisma.category.findFirst({ where: { id: categoryId, userId } });
  if (!category) throw notFound('Категория не найдена');
  return category;
}

async function findOwnNote(noteId, userId) {
  const note = await prisma.note.findFirst({
    where: { id: noteId, userId },
    include: noteInclude,
  });
  if (!note) throw notFound('Заметка не найдена');
  return note;
}

const router = Router();

// GET /api/notes?categoryId=&q=&pinned=1&trash=1
router.get('/', async (req, res) => {
  const query = validate(listQuerySchema, req.query);
  const where = {
    userId: req.user.id,
    deletedAt: query.trash === true ? { not: null } : null,
  };

  if (query.categoryId) where.categoryId = query.categoryId;
  if (query.pinned !== undefined) where.pinned = query.pinned;
  if (query.q) {
    const ids = await findNoteIdsByQuery(req.user.id, query.q, { trash: query.trash === true });
    if (!ids.length) {
      res.json({ items: [], total: 0 });
      return;
    }
    where.id = { in: ids };
  }

  const items = await prisma.note.findMany({
    where,
    include: noteInclude,
    orderBy: [{ pinned: 'desc' }, { updatedAt: 'desc' }],
  });

  res.json({ items: items.map(serializeNote), total: items.length });
});

// GET /api/notes/:id
router.get('/:id', async (req, res) => {
  const noteId = validateId(req.params.id);
  const note = await findOwnNote(noteId, req.user.id);
  res.json(serializeNote(note));
});

// POST /api/notes
router.post('/', async (req, res) => {
  const data = validate(createNoteSchema, req.body ?? {});
  const tags = normalizeTags(data.tags);
  await ensureCategoryExists(data.categoryId ?? null, req.user.id);

  const note = await prisma.note.create({
    data: {
      userId: req.user.id,
      title: data.title,
      body: sanitizeHtml(data.body ?? ''),
      pinned: data.pinned ?? false,
      categoryId: data.categoryId ?? null,
      tags: {
        create: tags.map((name) => ({
          tag: {
            connectOrCreate: {
              where: { userId_name: { userId: req.user.id, name } },
              create: { userId: req.user.id, name },
            },
          },
        })),
      },
    },
    include: noteInclude,
  });

  res.status(201).json(serializeNote(note));
});

// PATCH /api/notes/:id — частичное обновление, теги заменяются целиком.
router.patch('/:id', async (req, res) => {
  const noteId = validateId(req.params.id);
  const current = await findOwnNote(noteId, req.user.id);
  const data = validate(updateNoteSchema, req.body ?? {});
  const hasTags = data.tags !== undefined;
  const tags = hasTags ? normalizeTags(data.tags) : undefined;

  if (!hasTags && Object.keys(data).length === 0) {
    throw validationError('Нет полей для обновления', { _: 'Передайте хотя бы одно поле' });
  }

  if (data.categoryId !== undefined) {
    await ensureCategoryExists(data.categoryId, req.user.id);
  }

  const updateData = {};
  if (data.title !== undefined) updateData.title = data.title;
  if (data.body !== undefined) updateData.body = sanitizeHtml(data.body);
  if (data.pinned !== undefined) updateData.pinned = data.pinned;
  if (data.categoryId !== undefined) updateData.categoryId = data.categoryId;

  const updated = await prisma.$transaction(async (tx) => {
    await tx.note.update({ where: { id: current.id }, data: updateData });

    if (hasTags) {
      await tx.noteTag.deleteMany({ where: { noteId: current.id } });
      for (const name of tags) {
        const tag = await tx.tag.upsert({
          where: { userId_name: { userId: req.user.id, name } },
          create: { userId: req.user.id, name },
          update: {},
        });
        await tx.noteTag.create({ data: { noteId: current.id, tagId: tag.id } });
      }
    }

    return tx.note.findUnique({ where: { id: current.id }, include: noteInclude });
  });

  res.json(serializeNote(updated));
});

// DELETE /api/notes/:id — мягкое удаление (в корзину).
router.delete('/:id', async (req, res) => {
  const noteId = validateId(req.params.id);
  const note = await findOwnNote(noteId, req.user.id);
  await prisma.note.update({ where: { id: note.id }, data: { deletedAt: new Date() } });
  res.status(204).end();
});

// POST /api/notes/:id/restore — вернуть из корзины.
router.post('/:id/restore', async (req, res) => {
  const noteId = validateId(req.params.id);
  const note = await findOwnNote(noteId, req.user.id);
  const restored = await prisma.note.update({
    where: { id: note.id },
    data: { deletedAt: null },
    include: noteInclude,
  });
  res.json(serializeNote(restored));
});

// DELETE /api/notes/:id/hard — окончательное удаление.
router.delete('/:id/hard', async (req, res) => {
  const noteId = validateId(req.params.id);
  const note = await findOwnNote(noteId, req.user.id);
  await prisma.note.delete({ where: { id: note.id } });
  res.status(204).end();
});

// POST /api/notes/trash/clear — очистить корзину полностью.
router.post('/trash/clear', async (req, res) => {
  await prisma.note.deleteMany({
    where: { userId: req.user.id, deletedAt: { not: null } },
  });
  res.status(204).end();
});

export default router;
