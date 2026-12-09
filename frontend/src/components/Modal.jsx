import { useRef } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icon.jsx';
import { useEscapeKey } from '../hooks/useOnClickOutside.js';
import { useModalFocus } from '../hooks/useModalFocus.js';

// Базовая модалка: портал в body, блокировка прокрутки, Escape и клик по фону.
export function Modal({ title, children, footer, onClose, size }) {
  const dialogRef = useRef(null);
  useModalFocus(dialogRef);

  useEscapeKey(onClose);

  return createPortal(
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={`modal${size === 'wide' ? ' modal--wide' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        ref={dialogRef}
      >
        <div className="modal__header">
          <h2 className="modal__title">{title}</h2>
          <button type="button" className="modal__close" onClick={onClose} aria-label="Закрыть">
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className="modal__body">{children}</div>
        {footer ? <div className="modal__footer">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}
