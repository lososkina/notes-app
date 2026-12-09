import { Link } from 'react-router-dom';
import { formatDate } from '../utils/format.js';
import { Icon } from './Icon.jsx';
import { CategoryLabel } from './NoteCard.jsx';

// Закреплённая заметка: карточка с лавандовым фоном и иконкой булавки.
export function PinnedNoteCard({ note }) {
  const preview = note.preview || (note.body ? note.body.slice(0, 140) : 'Без текста');

  return (
    <Link
      to={`/notes/${note.id}`}
      className="pinned-card"
      aria-label={`Открыть закреплённую заметку «${note.title}»`}
    >
      <span className="pinned-card__pin" aria-hidden="true">
        <Icon name="pin" size={16} />
      </span>
      <div className="pinned-card__head">
        <CategoryLabel
          category={note.category}
          rootClass="pinned-card__category"
          nameClass="pinned-card__category-name"
        />
      </div>
      <h3 className="pinned-card__title">{note.title}</h3>
      <p className="pinned-card__preview">{preview}</p>
      <span className="pinned-card__date">{formatDate(note.updatedAt)}</span>
    </Link>
  );
}
