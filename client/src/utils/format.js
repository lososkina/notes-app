// Форматирование дат, чисел и имён под русскую локаль.
const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

const shortDateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: '2-digit',
});

const timeFormatter = new Intl.DateTimeFormat('ru-RU', {
  hour: '2-digit',
  minute: '2-digit',
});

function toDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(value) {
  const date = toDate(value);
  return date ? dateFormatter.format(date) : '';
}

export function formatShortDate(value) {
  const date = toDate(value);
  return date ? shortDateFormatter.format(date) : '';
}

export function formatDateTime(value) {
  const date = toDate(value);
  return date ? `${dateFormatter.format(date)}, ${timeFormatter.format(date)}` : '';
}

// «сегодня» / «вчера» / «2 дня назад» / дата
export function formatRelativeDay(value) {
  const date = toDate(value);
  if (!date) return '';
  const today = new Date();
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round((startOfToday - startOfDate) / 86400000);

  if (diffDays <= 0) return 'сегодня';
  if (diffDays === 1) return 'вчера';
  if (diffDays < 7) return `${diffDays} ${plural(diffDays, 'день', 'дня', 'дней')} назад`;
  return formatDate(value);
}

export function plural(count, one, few, many) {
  const abs = Math.abs(count) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return many;
  if (last > 1 && last < 5) return few;
  if (last === 1) return one;
  return many;
}

export function formatNotesCount(count) {
  return `${count} ${plural(count, 'заметка', 'заметки', 'заметок')}`;
}

// Инициалы для аватара. Для записи вида «Осокина О. С.» (фамилия + инициалы)
// макет использует порядок «ЛО» — инициал имени, затем инициал фамилии.
const SHORT_INITIAL_RE = /^[A-Za-zА-Яа-яЁё]\.$/;

export function getInitials(name, email) {
  const words = (name || '').trim().split(/\s+/).filter(Boolean);

  if (words.length >= 2) {
    const initialWords = words.filter((word) => SHORT_INITIAL_RE.test(word));
    const longWord = words.find((word) => !SHORT_INITIAL_RE.test(word));
    if (initialWords.length && longWord) {
      return `${initialWords[0][0]}${longWord[0]}`.toUpperCase();
    }
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }

  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();

  if (email) {
    const local = email.split('@')[0];
    const parts = local.split(/[._-]+/).filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  }

  return '?';
}

export function getDisplayName(user) {
  if (!user) return '';
  return (user.name || '').trim() || (user.email ? user.email.split('@')[0] : 'Пользователь');
}
