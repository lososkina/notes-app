import { Icon } from './Icon.jsx';

// Строка-карточка (корзина): иконка, заголовок, превью, метаданные и кнопки.
export function NoteRow({ note, meta, actions, busy = false }) {
  return (
    <div className="list-row" aria-busy={busy}>
      <span className="list-row__icon" aria-hidden="true">
        <Icon name="note" size={18} />
      </span>
      <div className="list-row__main">
        <p className="list-row__title">{note.title}</p>
        <p className="list-row__preview">{note.preview || 'Без текста'}</p>
      </div>
      <div className="list-row__aside">
        {meta ? <span className="list-row__meta">{meta}</span> : null}
        {actions ? <div className="list-row__actions">{actions}</div> : null}
      </div>
    </div>
  );
}
