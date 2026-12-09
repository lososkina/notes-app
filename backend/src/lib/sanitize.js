// Очистка HTML из поля body: редактор присылает разметку (contenteditable),
// но сервер не доверяет клиенту. Разрешён только узкий набор тегов,
// атрибуты у ссылок и картинок — лишь http(s)-адреса.

const ALLOWED_TAGS = new Set([
  'b', 'strong', 'i', 'em', 'u', 's', 'strike', 'br',
  'p', 'div', 'ul', 'ol', 'li', 'a', 'img',
  'h1', 'h2', 'h3', 'blockquote',
]);

// Целые блоки вырезаются вместе с содержимым до разбора тегов.
const DANGEROUS_BLOCKS = /<\s*(script|style|iframe|object|embed|svg|math|template)[\s\S]*?<\s*\/\s*\1\s*>/gi;
const COMMENTS = /<!--[\s\S]*?-->/g;
const TAG_RE = /<\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;

function readAttr(attrs, name) {
  const re = new RegExp(`${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'i');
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
  return String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

const SAFE_EMPTY = '<br>';
const ALLOWED_NAMES = [...ALLOWED_TAGS].join('|');
const LEFTOVER_LT = new RegExp(`<(?!\\/?(?:${ALLOWED_NAMES})\\b)`, 'gi');

export function sanitizeHtml(input) {
  if (typeof input !== 'string') return '';
  let s = input.slice(0, 40000);

  s = s.replace(DANGEROUS_BLOCKS, '').replace(COMMENTS, '');

  s = s.replace(TAG_RE, (match, closing, rawName, attrs) => {
    const tag = rawName.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) {
      // неразрешённый тег показываем как текст, а не выбрасываем содержимое
      return match.replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }
    if (closing) return `</${tag}>`;
    if (tag === 'br') return '<br>';
    if (tag === 'a') {
      const href = readAttr(attrs, 'href').trim();
      if (!isHttpUrl(href)) return '<a>';
      return `<a href="${escapeAttr(href)}" rel="noopener noreferrer" target="_blank">`;
    }
    if (tag === 'img') {
      const src = readAttr(attrs, 'src').trim();
      if (!isHttpUrl(src)) return '';
      const alt = readAttr(attrs, 'alt').trim().slice(0, 200);
      return `<img src="${escapeAttr(src)}" alt="${escapeAttr(alt)}" loading="lazy">`;
    }
    return `<${tag}>`;
  });

  // всё, что осталось «сырым» угловым скобкам вне разрешённых тегов, — текст
  s = s.replace(LEFTOVER_LT, '&lt;');

  // пустой редактор присылает <br>/<div><br></div> — нормализуем к пустой строке.
  // Картинка без текста — это содержимое, её не выкидываем.
  const textOnly = s.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
  const hasImage = /<img\b/i.test(s);
  if (!textOnly && !hasImage) return '';
  return s;
}

// Текст без разметки — для preview и поиска по смыслу.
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
