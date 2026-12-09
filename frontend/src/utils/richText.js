// Нормализация HTML из contenteditable: браузеры (особенно Chrome) вставляют
// списки внутрь абзаца (<p><ul>…) — это невалидная разметка, из-за которой
// стили и превью выглядят непредсказуемо. Приводим к плоской структуре блоков.

const BLOCK_TAGS = new Set(['UL', 'OL', 'DIV', 'P', 'H1', 'H2', 'H3', 'BLOCKQUOTE', 'LI']);
const INLINE_WRAPPERS = 'b,strong,i,em,u,s,strike';

export function normalizeBodyHtml(html) {
  const source = String(html ?? '').trim();
  if (!source) return '';

  const doc = new DOMParser().parseFromString(`<div id="__root">${source}</div>`, 'text/html');
  const root = doc.getElementById('__root');
  if (!root) return source;

  // 1. разворачиваем p/div, внутри которых лежат блочные элементы
  let changed = true;
  let guard = 0;
  while (changed && guard < 50) {
    changed = false;
    guard += 1;
    root.querySelectorAll('p, div').forEach((node) => {
      const hasBlockChild = [...node.children].some((child) => BLOCK_TAGS.has(child.tagName));
      if (hasBlockChild) {
        node.replaceWith(...node.childNodes);
        changed = true;
      }
    });
  }

  // 2. пустые инлайн-обёртки вида <b><br></b> и <i></i> не несут смысла
  root.querySelectorAll(INLINE_WRAPPERS).forEach((node) => {
    const hasText = node.textContent.replace(/\u00a0/g, ' ').trim().length > 0;
    const hasMedia = node.querySelector('img, a');
    if (!hasText && !hasMedia) node.remove();
  });

  // 3. пустые абзацы в конце (браузер добавляет их после Enter) убираем
  while (root.lastElementChild && root.lastElementChild.tagName === 'P'
    && !root.lastElementChild.textContent.trim()
    && !root.lastElementChild.querySelector('img')) {
    root.lastElementChild.remove();
  }

  const result = root.innerHTML.trim();

  // пустой редактор может прийти как <br> / <p><br></p> — считаем пустым.
  // Картинка без текста — это не пустая заметка.
  const textOnly = result.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
  const hasImage = Boolean(root.querySelector('img'));
  if (!textOnly && !hasImage) return '';
  return result;
}

// Приблизительная длина текста (для лимита 20000 символов).
export function bodyTextLength(html) {
  return String(html ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim().length;
}
