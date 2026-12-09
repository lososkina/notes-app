import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon.jsx';
import { useEscapeKey, useOnClickOutside } from '../hooks/useOnClickOutside.js';

// Выпадающий выбор категории в редакторе: точка цвета + «Категория: …» + шеврон.
// Клавиатура по ARIA APG (listbox): стрелки, Home/End, Enter/Space, Esc, буквы.
export function CategorySelect({ categories, value, onChange, disabled = false }) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const optionRefs = useRef([]);

  const options = [{ id: null, name: 'Без категории', color: '#9CA3AF' }, ...categories];
  const selectedIndex = Math.max(
    0,
    options.findIndex((category) => category.id === value),
  );

  const close = (restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  };

  const openMenu = () => {
    setActiveIndex(selectedIndex);
    setOpen(true);
  };

  const choose = (index) => {
    const option = options[index];
    if (!option) return;
    onChange(option.id);
    close(true);
  };

  useOnClickOutside(rootRef, () => close(false), open);
  useEscapeKey(() => close(true), open);

  useEffect(() => {
    if (!open) return;
    const node = optionRefs.current[activeIndex];
    node?.focus();
    node?.scrollIntoView({ block: 'nearest' });
  }, [open, activeIndex]);

  const handleKeyDown = (event) => {
    if (disabled) return;
    const { key } = event;

    if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Home' || key === 'End') {
      event.preventDefault();
      if (!open) {
        openMenu();
        return;
      }
      if (key === 'Home') setActiveIndex(0);
      else if (key === 'End') setActiveIndex(options.length - 1);
      else setActiveIndex((index) => {
        const next = key === 'ArrowDown' ? index + 1 : index - 1;
        if (next < 0) return options.length - 1;
        if (next >= options.length) return 0;
        return next;
      });
      return;
    }

    if (key === 'Enter' || key === ' ') {
      event.preventDefault();
      if (open) choose(activeIndex);
      else openMenu();
      return;
    }

    if (key === 'Escape') {
      event.preventDefault();
      close(true);
      return;
    }

    if (key === 'Tab') {
      close(false);
      return;
    }

    if (key.length === 1 && /\p{L}|\p{N}/u.test(key)) {
      event.preventDefault();
      if (!open) openMenu();
      const search = key.toLowerCase();
      const found = options.findIndex((option) => option.name.toLowerCase().startsWith(search));
      if (found >= 0) setActiveIndex(found);
    }
  };

  return (
    <div className="select editor-select" ref={rootRef} onKeyDown={handleKeyDown}>
      <button
        ref={triggerRef}
        type="button"
        className={`select__trigger${open ? ' select__trigger--open' : ''}`}
        onClick={() => (open ? close(true) : openMenu())}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls="category-listbox"
      >
        <span className="dot dot--md" style={{ background: options[selectedIndex]?.color || '#9CA3AF' }} aria-hidden="true" />
        <span className="select__label">{value ? `Категория: ${options[selectedIndex]?.name}` : 'Категория: Без категории'}</span>
        <span className="select__chevron" aria-hidden="true">
          <Icon name="chevronDown" size={16} />
        </span>
      </button>

      {open ? (
        <div className="select__menu" role="listbox" aria-label="Категория заметки" id="category-listbox">
          {options.map((option, index) => {
            const isSelected = option.id === value;
            return (
              <button
                key={option.id ?? 'none'}
                ref={(element) => {
                  optionRefs.current[index] = element;
                }}
                type="button"
                role="option"
                id={`category-option-${index}`}
                tabIndex={-1}
                aria-selected={isSelected}
                className={`select__option${isSelected ? ' select__option--selected' : ''}${activeIndex === index ? ' select__option--highlighted' : ''}`}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => choose(index)}
              >
                <span className="dot dot--md" style={{ background: option.color }} aria-hidden="true" />
                <span>{option.name}</span>
                {isSelected ? <Icon name="check" size={16} /> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
