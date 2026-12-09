import { validationError } from '../errors.js';

// Нормализация тегов: без «#», без лишних пробелов, в нижнем регистре,
// без дублей; не больше 10 тегов, каждый не длиннее 30 символов.
export function normalizeTags(rawTags) {
  const tags = [];
  for (const raw of rawTags ?? []) {
    const name = String(raw ?? '')
      .replace(/^#+/, '')
      .trim()
      .replace(/\s+/g, ' ')
      .toLowerCase();

    if (!name) {
      throw validationError('Тег не может быть пустым', { tags: 'Пустой тег' });
    }
    if (name.length > 30) {
      throw validationError('Тег не длиннее 30 символов', { tags: `Тег «${name}» длиннее 30 символов` });
    }
    if (!tags.includes(name)) tags.push(name);
  }
  if (tags.length > 10) {
    throw validationError('Не больше 10 тегов у заметки', { tags: 'Не больше 10 тегов' });
  }
  return tags;
}
