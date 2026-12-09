import { Icon } from './Icon.jsx';

// Пустое состояние с иконкой, текстом и действием (по требованиям — с кнопкой).
export function EmptyState({ icon = 'note', title, description, actions }) {
  return (
    <div className="empty">
      <span className="empty__icon">
        <Icon name={icon} size={22} />
      </span>
      <p className="empty__title">{title}</p>
      {description ? <p className="empty__description">{description}</p> : null}
      {actions ? <div className="empty__actions">{actions}</div> : null}
    </div>
  );
}
