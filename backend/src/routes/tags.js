import { Router } from 'express';
import { prisma } from '../prisma.js';

const router = Router();

// GET /api/tags — теги пользователя и число неудалённых заметок с каждым тегом.
router.get('/', async (req, res) => {
  const rows = await prisma.noteTag.findMany({
    where: {
      tag: { userId: req.user.id },
      note: { userId: req.user.id, deletedAt: null },
    },
    select: { tag: { select: { name: true } } },
  });

  const counts = new Map();
  for (const row of rows) {
    counts.set(row.tag.name, (counts.get(row.tag.name) ?? 0) + 1);
  }

  const tags = [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));

  res.json(tags);
});

export default router;
