import { useEffect } from 'react';

// Фокус в модалке: запоминаем триггер, уводим фон из Tab и дерева доступности,
// держим Tab внутри диалога и возвращаем фокус на место при закрытии.
const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'textarea:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

export function useModalFocus(dialogRef, initialFocusRef) {
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const root = document.getElementById('root');
    const previousOverflow = document.body.style.overflow;

    root?.setAttribute('inert', '');
    document.body.style.overflow = 'hidden';

    const dialog = dialogRef.current;
    const preferred =
      initialFocusRef?.current ||
      dialog?.querySelector('[data-autofocus]') ||
      dialog?.querySelector(FOCUSABLE);
    preferred?.focus();

    const onKeyDown = (event) => {
      if (event.key !== 'Tab' || !dialog) return;
      const focusable = [...dialog.querySelectorAll(FOCUSABLE)].filter(
        (element) => element.offsetParent !== null || element === document.activeElement,
      );
      if (!focusable.length) {
        event.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !dialog.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !dialog.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      root?.removeAttribute('inert');
      document.body.style.overflow = previousOverflow;
      if (previous && document.contains(previous)) previous.focus();
    };
  }, [dialogRef, initialFocusRef]);
}
