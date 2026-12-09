import { useRef } from 'react';
import { createPortal } from 'react-dom';
import { useEscapeKey } from '../hooks/useOnClickOutside.js';
import { useModalFocus } from '../hooks/useModalFocus.js';

// Диалог подтверждения для необратимых действий (удаление, очистка корзины).
export function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Удалить',
  cancelLabel = 'Отмена',
  tone = 'danger',
  loading = false,
  onConfirm,
  onClose,
}) {
  const cancelRef = useRef(null);
  const dialogRef = useRef(null);
  useModalFocus(dialogRef, cancelRef);

  useEscapeKey(() => {
    if (!loading) onClose();
  });

  return createPortal(
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !loading) onClose();
      }}
    >
      <div
        className="modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-message"
        ref={dialogRef}
      >
        <h2 className="modal__title" id="confirm-dialog-title">
          {title}
        </h2>
        <p className="modal__body" id="confirm-dialog-message">
          {message}
        </p>
        <div className="modal__footer">
          <button ref={cancelRef} type="button" className="btn btn--ghost" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`btn ${tone === 'danger' ? 'btn--danger' : 'btn--primary'}`}
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? <span className="spinner" /> : null}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
