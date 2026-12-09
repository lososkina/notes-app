import { useState } from 'react';
import { api } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { validateCategoryName } from '../utils/validation.js';
import { Modal } from './Modal.jsx';

const COLORS = ['#4C6FFF', '#22C55E', '#F59E0B', '#8B5CF6', '#F43F5E', '#0EA5E9', '#14B8A6', '#6B7280'];

// Создание и редактирование категории: название + цвет из палитры макета.
export function CategoryModal({ category = null, onClose, onSaved, onDelete }) {
  const toast = useToast();
  const isEdit = Boolean(category);
  const [name, setName] = useState(category?.name ?? '');
  const [color, setColor] = useState(category?.color ?? COLORS[0]);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nameError = validateCategoryName(name);
    if (nameError) {
      setError(nameError);
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const payload = { name: name.trim(), color };
      const saved = isEdit
        ? await api.categories.update(category.id, payload)
        : await api.categories.create(payload);
      toast.success(isEdit ? 'Категория обновлена' : 'Категория создана');
      onSaved(saved);
    } catch (requestError) {
      const fieldError =
        requestError.fields?.name ||
        (requestError.code === 'CONFLICT' ? 'Категория с таким названием уже существует' : null);
      if (fieldError) {
        setError(fieldError);
      } else {
        toast.error(requestError.message);
      }
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={isEdit ? 'Редактировать категорию' : 'Новая категория'}
      onClose={() => {
        if (!submitting) onClose();
      }}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={submitting}>
            Отмена
          </button>
          <button type="submit" form="category-form" className="btn btn--primary" disabled={submitting}>
            {submitting ? <span className="spinner" /> : null}
            {isEdit ? 'Сохранить' : 'Создать'}
          </button>
        </>
      }
    >
      <form id="category-form" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label className="field__label" htmlFor="category-name">
            Название
          </label>
          <input
            id="category-name"
            data-autofocus
            className={`field__input${error ? ' field__input--error' : ''}`}
            type="text"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              if (error) setError(null);
            }}
            placeholder="Например, Учёба"
            maxLength={60}
            autoComplete="off"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'category-name-error' : undefined}
          />
          {error ? (
            <span className="field__error" id="category-name-error" role="alert">
              {error}
            </span>
          ) : null}
        </div>

        <div className="field" style={{ marginTop: 20 }}>
          <span className="field__label" id="category-color-label">
            Цвет
          </span>
          <div className="color-swatches" role="radiogroup" aria-labelledby="category-color-label">
            {COLORS.map((swatch) => (
              <button
                key={swatch}
                type="button"
                className={`color-swatch${color === swatch ? ' color-swatch--selected' : ''}`}
                style={{ background: swatch, color: swatch }}
                onClick={() => setColor(swatch)}
                role="radio"
                aria-checked={color === swatch}
                aria-label={`Цвет ${swatch}`}
              />
            ))}
          </div>
        </div>

        {isEdit && onDelete ? (
          <div className="category-modal__danger">
            <button
              type="button"
              className="btn btn--ghost-danger"
              onClick={() => onDelete(category)}
              disabled={submitting}
            >
              Удалить категорию
            </button>
          </div>
        ) : null}
      </form>
    </Modal>
  );
}
