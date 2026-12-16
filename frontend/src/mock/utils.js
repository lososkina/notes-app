// Очистка HTML и вспомогательные функции имитации API.
// Повторяет поведение серверных lib/sanitize.js, lib/tags.js и lib/search.js,
// чтобы фронтенд работал с теми же данными и теми же правилами.

import { validationError } from './errors.js';

export const NOTE_TITLE_MAX = 120;
export const NOTE_BODY_MAX = 20000;
export const TAGS_MAX_COUNT = 10;
export const TAG_MAX_LENGTH = 30;

const ALLOWED_TAGS = new Set([
  'b', 'strong', 'i', 'em', 'u', 's', 'strike', 'br',
  'p', 'div', 'ul', 'ol', 'li', 'a', 'img',
  'h1', 'h2', 'h3', 'blockquote',
]);

const DANGEROUS_BLOCKS = /<\s*(script|style|iframe|object|embed|svg|math|template)[\s\S]*?<\s*\/\s*\1\s*>/gi;
const COMMENTS = /<!--[\s\S]*?-->/g;
const TAG_RE = /<\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;
const HREF_RE = /href\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'>]+))/i;
const SRC_RE = /src\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'>]+))/i;
const ALT_RE = /alt\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'>]+))/i;

function readAttr(attrs, re) {
  const match = attrs.match(re);
  if (!match) return '';
  return match[2] ?? match[3] ?? match[4] ?? '';
}

function isHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function escapeAttr(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

const ALLOWED_NAMES = [...ALLOWED_TAGS].join('|');
const LEFTOVER_LT = new RegExp('<(?!\\/?(?:' + ALLOWED_NAMES + ')\\b)', 'gi');

export function sanitizeHtml(input) {
  if (typeof input !== 'string') return '';
  let s = input.slice(0, 40000);

  s = s.replace(DANGEROUS_BLOCKS, '').replace(COMMENTS, '');

  s = s.replace(TAG_RE, (match, closing, rawName, attrs) => {
    const tag = rawName.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) {
      return match.replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }
    if (closing) return '</' + tag + '>';
    if (tag === 'br') return '<br>';
    if (tag === 'a') {
      const href = readAttr(attrs, HREF_RE).trim();
      if (!isHttpUrl(href)) return '<a>';
      return '<a href="' + escapeAttr(href) + '" rel="noopener noreferrer" target="_blank">';
    }
    if (tag === 'img') {
      const src = readAttr(attrs, SRC_RE).trim();
      if (!isHttpUrl(src)) return '';
      const alt = readAttr(attrs, ALT_RE).trim().slice(0, 200);
      return '<img src="' + escapeAttr(src) + '" alt="' + escapeAttr(alt) + '" loading="lazy">';
    }
    return '<' + tag + '>';
  });

  s = s.replace(LEFTOVER_LT, '&lt;');

  const textOnly = s.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
  const hasImage = /<img\b/i.test(s);
  if (!textOnly && !hasImage) return '';
  return s;
}

export function htmlToText(input) {
  return String(input ?? '')
    .replace(/<\s*br\s*\/?>/gi, ' ')
    .replace(/<\/(p|div|li|h1|h2|h3|blockquote)>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function makePreview(body, limit = 140) {
  const text = htmlToText(body);
  return text.length > limit ? text.slice(0, limit) : text;
}

export function normalizeTags(rawTags) {
  const tags = [];
  for (const raw of rawTags ?? []) {
    const name = String(raw ?? '')
      .replace(/^#+/, '')
      .trim()
      .replace(/\s+/g, ' ')
      .toLowerCase();

    if (!name) throw validationError('Тег не может быть пустым', { tags: 'Пустой тег' });
    if (name.length > TAG_MAX_LENGTH) {
      throw validationError('Тег не длиннее 30 символов', {
        tags: 'Тег «' + name + '» длиннее 30 символов',
      });
    }
    if (!tags.includes(name)) tags.push(name);
  }
  if (tags.length > TAGS_MAX_COUNT) {
    throw validationError('Не больше 10 тегов у заметки', { tags: 'Не больше 10 тегов' });
  }
  return tags;
}

function normalizeText(value) {
  return String(value ?? '').toLowerCase().replace(/ё/g, 'е');
}

// Поиск: все слова запроса должны встретиться в заголовке или тексте заметки.
// Учитываем начало слова («психо» → «психология»), как в полнотекстовом поиске.
export function matchesQuery(note, query) {
  const text = normalizeText(note.title + ' ' + htmlToText(note.body));
  const words = text.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const terms = normalizeText(query)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .slice(0, 8);

  if (!terms.length) return true;
  return terms.every((term) => text.includes(term) || words.some((word) => word.startsWith(term)));
}
