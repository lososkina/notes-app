import { Link } from 'react-router-dom';
import { formatDate, formatShortDate } from '../utils/format.js';

const FALLBACK_COLOR = '#9CA3AF';

// «dot + название категории» — цвет задаётся категорией заметки.
export function CategoryLabel({ category, rootClass = '', nameClass = '' }) {
  const color = category?.color || FALLBACK_COLOR;
  return (
    <span className={rootClass} style={{ '--category-color': color }}>
      <span className="dot" style={{ background: color }} aria-hidden="true" />
      <span className={nameClass}>{category?.name || 'Без категории'}</span>
    </span>
  );
}

function previewText(note) {
  return note.preview || (note.body ? note.body.slice(0, 140) : 'Без текста');
}

// Карточка заметки в сетке «Остальные» (десктоп: 3 колонки, мобильный: список).
export function NoteCard({ note }) {
  return (
    <Link to={`/notes/${note.id}`} className="note-card" aria-label={`Открыть заметку «${note.title}»`}>
      <div className="note-card__head">
        <CategoryLabel
          category={note.category}
          rootClass="note-card__category"
          nameClass="note-card__category-name"
        />
        <span className="note-card__date note-card__date--short">{formatShortDate(note.updatedAt)}</span>
      </div>
      <h3 className="note-card__title">{note.title}</h3>
      <p className="note-card__preview">{previewText(note)}</p>
      <div className="note-card__bottom">
        <span className="note-card__date">{formatDate(note.updatedAt)}</span>
        {note.tags && note.tags.length ? (
          <div className="note-card__tags">
            {note.tags.slice(0, 2).map((tag) => (
              <span className="tag" key={tag}>
                #{tag}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </Link>
  );
}
