import { useRef, useState } from 'react';
import { Icon } from './Icon.jsx';
import { useEscapeKey, useOnClickOutside } from '../hooks/useOnClickOutside.js';

// Выпадающий выбор категории в редакторе: точка цвета + «Категория: …» + шеврон.
export function CategorySelect({ categories, value, onChange, disabled = false }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const close = () => setOpen(false);

  useOnClickOutside(rootRef, close, open);
  useEscapeKey(close, open);

  const selected = categories.find((category) => category.id === value) || null;
  const selectedColor = selected?.color || '#9CA3AF';

  return (
    <div className="select editor-select" ref={rootRef}>
      <button
        type="button"
        className={`select__trigger${open ? ' select__trigger--open' : ''}`}
        onClick={() => setOpen((current) => !current)}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="dot dot--md" style={{ background: selectedColor }} aria-hidden="true" />
        <span className="select__label">{selected ? `Категория: ${selected.name}` : 'Категория: Без категории'}</span>
        <span className="select__chevron" aria-hidden="true">
          <Icon name="chevronDown" size={16} />
        </span>
      </button>

      {open ? (
        <div className="select__menu" role="listbox" aria-label="Категория заметки">
          <button
            type="button"
            role="option"
            aria-selected={!value}
            className={`select__option${!value ? ' select__option--selected' : ''}`}
            onClick={() => {
              onChange(null);
              close();
            }}
          >
            <span className="dot dot--md" style={{ background: '#9CA3AF' }} aria-hidden="true" />
            <span>Без категории</span>
            {!value ? <Icon name="check" size={16} /> : null}
          </button>

          {categories.map((category) => {
            const isSelected = category.id === value;
            return (
              <button
                key={category.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`select__option${isSelected ? ' select__option--selected' : ''}`}
                onClick={() => {
                  onChange(category.id);
                  close();
                }}
              >
                <span className="dot dot--md" style={{ background: category.color }} aria-hidden="true" />
                <span>{category.name}</span>
                {isSelected ? <Icon name="check" size={16} /> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
