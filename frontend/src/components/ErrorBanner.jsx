import { Icon } from './Icon.jsx';

// Баннер ошибки с кнопкой «Повторить» (требование к состояниям error).
export function ErrorBanner({ message, onRetry, className = '' }) {
  return (
    <div className={`banner banner--error ${className}`.trim()} role="alert">
      <span className="banner__icon">
        <Icon name="alert" size={18} />
      </span>
      <span className="banner__text">{message}</span>
      {onRetry ? (
        <button type="button" className="banner__action" onClick={onRetry}>
          Повторить
        </button>
      ) : null}
    </div>
  );
}
