// Преобразование моделей Prisma в формат ответов из notes-app/API.md.
import { htmlToText } from './sanitize.js';

// preview — первые 140 символов текста заметки без разметки и переносов строк.
export function makePreview(body, limit = 140) {
  const text = htmlToText(body);
  return text.length > limit ? text.slice(0, limit) : text;
}

export function serializeUser(user) {
  return { id: user.id, email: user.email, name: user.name };
}

export function serializeCategory(category) {
  const count = category._count?.notes ?? category.count ?? 0;
  return { id: category.id, name: category.name, color: category.color, count };
}

export function serializeNote(note) {
  return {
    id: note.id,
    title: note.title,
    body: note.body,
    preview: makePreview(note.body),
    category: note.category
      ? { id: note.category.id, name: note.category.name, color: note.category.color }
      : null,
    // Сортировка по кодовым точкам (без localeCompare), чтобы порядок был
    // одинаковым на любой машине.
    tags: (note.tags ?? []).map((noteTag) => noteTag.tag.name).sort(),
    pinned: note.pinned,
    deletedAt: note.deletedAt ? note.deletedAt.toISOString() : null,
    createdAt: note.createdAt.toISOString(),
    updatedAt: note.updatedAt.toISOString(),
  };
}

// Общая конструкция include для выборки заметки вместе с категорией и тегами.
export const noteInclude = {
  category: { select: { id: true, name: true, color: true } },
  tags: { include: { tag: { select: { name: true } } } },
};

// include для категории со счётчиком неудалённых заметок.
export const categoryInclude = {
  _count: { select: { notes: { where: { deletedAt: null } } } },
};
