import { useState } from 'react';
import { api, resetDemoData } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { getDisplayName } from '../utils/format.js';
import { Avatar } from '../components/Avatar.jsx';
import { PageHeader } from '../components/PageHeader.jsx';
import { Icon } from '../components/Icon.jsx';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';

// Профиль: данные пользователя, смена пароля и выход.
export function ProfilePage() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const handlePassword = async (event) => {
    event.preventDefault();
    if (newPassword.length < 8) {
      setError('Новый пароль должен быть не короче 8 символов');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await api.auth.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      toast.success('Пароль изменён');
    } catch (requestError) {
      setError(
        requestError.fields?.currentPassword ||
          requestError.fields?.newPassword ||
          requestError.message ||
          'Не удалось изменить пароль',
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Возвращает заложенный набор данных: удобно перед показом курсовой.
  const handleReset = async () => {
    setResetting(true);
    try {
      await resetDemoData();
      toast.success('Демо-данные восстановлены');
      window.location.assign(import.meta.env.BASE_URL || '/');
    } catch (resetError) {
      toast.error(resetError.message || 'Не удалось сбросить данные');
      setResetting(false);
      setResetOpen(false);
    }
  };

  return (
    <div className="page">
      <PageHeader title="Профиль" />

      <div className="profile-card">
        <Avatar user={user} size="lg" />
        <div className="profile-card__info">
          <p className="profile-card__name">{getDisplayName(user)}</p>
          <p className="profile-card__email">{user?.email}</p>
        </div>
      </div>

      <section className="profile-section" aria-labelledby="password-title">
        <h2 className="profile-section__title" id="password-title">
          Сменить пароль
        </h2>
        <p className="profile-section__hint">
          Понадобится текущий пароль. После смены вход останется активным в этом браузере.
        </p>
        <form className="profile-form" onSubmit={handlePassword} noValidate>
          <input
            type="email"
            name="username"
            autoComplete="username"
            value={user?.email ?? ''}
            readOnly
            hidden
          />
          <div className="field">
            <label className="field__label" htmlFor="current-password">
              Текущий пароль
            </label>
            <input
              id="current-password"
              className="field__input"
              type="password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              autoComplete="current-password"
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'password-form-error' : undefined}
            />
          </div>
          <div className="field">
            <label className="field__label" htmlFor="new-password">
              Новый пароль
            </label>
            <input
              id="new-password"
              className="field__input"
              type="password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              placeholder="Минимум 8 символов"
              autoComplete="new-password"
              minLength={8}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'password-form-error' : undefined}
            />
          </div>
          {error ? (
            <p className="field__error profile-form__error" id="password-form-error" role="alert">
              {error}
            </p>
          ) : null}
          <div className="profile-form__actions">
            <button type="submit" className="btn btn--primary" disabled={submitting}>
              {submitting ? <span className="spinner" /> : null}
              Сохранить пароль
            </button>
          </div>
        </form>
      </section>

      <div className="profile-actions">
        <button type="button" className="btn btn--ghost" onClick={() => setResetOpen(true)}>
          Сбросить демо-данные
        </button>
        <button type="button" className="btn btn--ghost-danger" onClick={logout}>
          <Icon name="logout" size={16} />
          Выйти из аккаунта
        </button>
      </div>

      {resetOpen ? (
        <ConfirmDialog
          title="Сбросить демо-данные?"
          message="Все заметки, категории и изменения вернутся к заложенному набору. Восстановить текущие данные не получится."
          confirmLabel="Сбросить"
          loading={resetting}
          onConfirm={handleReset}
          onClose={() => {
            if (!resetting) setResetOpen(false);
          }}
        />
      ) : null}
    </div>
  );
}
