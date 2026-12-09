import { useRef } from 'react';
import { Icon } from './Icon.jsx';

// Поле поиска из макета: 280×40, иконка лупы, placeholder «Поиск по заметкам…».
export function SearchInput({ value, onChange, onKeyDown, placeholder = 'Поиск по заметкам…', id = 'notes-search' }) {
  const inputRef = useRef(null);
  const clear = () => {
    onChange('');
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  return (
    <div className="search" role="search">
      <span className="search__icon">
        <Icon name="search" size={18} />
      </span>
      <input
        ref={inputRef}
        id={id}
        className="search__input"
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        aria-label="Поиск по заметкам"
        autoComplete="off"
      />
      {value ? (
        <button
          type="button"
          className="search__clear"
          onClick={clear}
          aria-label="Очистить поиск"
        >
          <Icon name="close" size={14} />
        </button>
      ) : null}
    </div>
  );
}
