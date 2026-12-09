import { Icon } from './Icon.jsx';
import { formatNotesCount } from '../utils/format.js';

// Карточка категории: цветной квадрат с папкой, счётчик, дата изменения, 2 последних заголовка.
export function CategoryCard({ category, meta, lastTitles = [], onOpen }) {
  const countLabel = formatNotesCount(category.count ?? 0);
  const metaText = meta ? `${countLabel} · ${meta}` : countLabel;

  return (
    <article className="category-card">
      <div className="category-card__head">
        <span
          className="category-card__icon"
          style={{ background: category.color || '#6B7280' }}
          aria-hidden="true"
        >
          <Icon name="folder" size={20} />
        </span>
        <div className="category-card__main">
          <h3 className="category-card__title">{category.name}</h3>
          <p className="category-card__meta">{metaText}</p>
        </div>
        <button
          type="button"
          className="category-card__open"
          onClick={onOpen}
          aria-label={`Открыть заметки категории «${category.name}»`}
        >
          Открыть
        </button>
      </div>

      <div className="category-card__notes">
        {lastTitles.length ? (
          lastTitles.map((title) => (
            <span className="category-card__note" key={title}>
              {title}
            </span>
          ))
        ) : (
          <span className="category-card__note category-card__note--empty">Заметок пока нет</span>
        )}
      </div>
    </article>
  );
}
