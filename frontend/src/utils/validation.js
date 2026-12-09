// Валидация форм: те же правила, что описаны в контракте API.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const NOTE_TITLE_MAX = 120;
export const NOTE_BODY_MAX = 20000;
export const TAG_MAX_LENGTH = 30;
export const TAGS_MAX_COUNT = 10;

export function validateEmail(value) {
  const email = (value || '').trim();
  if (!email) return 'Введите e-mail';
  if (!EMAIL_RE.test(email)) return 'Введите корректный e-mail';
  return null;
}

export function validatePassword(value) {
  const password = value || '';
  if (!password) return 'Введите пароль';
  if (password.length < 8) return 'Минимум 8 символов';
  return null;
}

export function validateName(value) {
  const name = (value || '').trim();
  if (!name) return 'Введите имя';
  if (name.length < 2) return 'Минимум 2 символа';
  return null;
}

export function validateNoteTitle(value) {
  const title = (value || '').trim();
  if (!title) return 'Введите заголовок заметки';
  if (title.length > NOTE_TITLE_MAX) return `Заголовок не длиннее ${NOTE_TITLE_MAX} символов`;
  return null;
}

export function validateCategoryName(value) {
  const name = (value || '').trim();
  if (!name) return 'Введите название категории';
  if (name.length > 40) return 'Название не длиннее 40 символов';
  return null;
}

// Разбор строки тегов: запятая и перенос строки — разделители, «#» отбрасываем.
export function parseTagInput(value) {
  return (value || '')
    .split(/[,\n]/)
    .map((tag) => tag.trim().replace(/^#+/, '').trim())
    .filter(Boolean);
}

export function normalizeTag(value) {
  return (value || '').trim().replace(/^#+/, '').trim();
}
