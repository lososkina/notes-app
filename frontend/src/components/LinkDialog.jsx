import { useState } from 'react';
import { Modal } from './Modal.jsx';

// Вставка ссылки: вместо браузерного prompt — обычная модалка с проверкой адреса.
export function LinkDialog({ initialText = '', onInsert, onClose }) {
  const [url, setUrl] = useState('https://');
  const [text, setText] = useState(initialText);
  const [error, setError] = useState(null);

  const submit = (event) => {
    event.preventDefault();
    const value = url.trim();
    if (!/^https?:\/\/\S+$/i.test(value)) {
      setError('Адрес должен начинаться с http:// или https://');
      return;
    }
    onInsert(value, text.trim());
  };

  return (
    <Modal
      title="Добавить ссылку"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Отмена
          </button>
          <button type="submit" form="link-form" className="btn btn--primary">
            Вставить
          </button>
        </>
      }
    >
      <form id="link-form" onSubmit={submit} noValidate>
        <div className="field">
          <label className="field__label" htmlFor="link-url">
            Адрес ссылки
          </label>
          <input
            id="link-url"
            data-autofocus
            className={`field__input${error ? ' field__input--error' : ''}`}
            type="url"
            value={url}
            onChange={(event) => {
              setUrl(event.target.value);
              if (error) setError(null);
            }}
            placeholder="https://example.com"
            autoComplete="off"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'link-url-error' : undefined}
          />
          {error ? (
            <span className="field__error" id="link-url-error" role="alert">
              {error}
            </span>
          ) : null}
        </div>
        <div className="field" style={{ marginTop: 16 }}>
          <label className="field__label" htmlFor="link-text">
            Текст ссылки
          </label>
          <input
            id="link-text"
            className="field__input"
            type="text"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Оставьте пустым, чтобы показать адрес"
            autoComplete="off"
          />
        </div>
      </form>
    </Modal>
  );
}
