import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { DEMO_ACCOUNT, resetDemoData } from '../api/client.js';
import { Icon } from '../components/Icon.jsx';
import { ErrorBanner } from '../components/ErrorBanner.jsx';
import { validateEmail, validateName, validatePassword } from '../utils/validation.js';
import logoUrl from '../assets/logo.png';

const SHOWCASE_CARDS = [
  {
    className: 'showcase-card--blue',
    title: 'Конспект по психологии',
    preview: 'Лекция 12. Когнитивные искажения…',
  },
  {
    className: 'showcase-card--violet',
    title: 'Идеи для проекта',
    preview: 'Приложение для заметок с категориями и тегами…',
  },
  {
    className: 'showcase-card--green',
    title: 'План на неделю',
    preview: 'Пн: лекции до 15:00, Вт: курсовая, Ср: практика…',
  },
];

const FIELD_KEYS = ['name', 'email', 'password'];

function mapServerFields(fields) {
  const result = {};
  FIELD_KEYS.forEach((key) => {
    if (fields && fields[key]) result[key] = fields[key];
  });
  return result;
}

// Экран 1: вход и регистрация на одной странице (режим задаётся маршрутом).
export function LoginPage({ mode = 'login' }) {
  const isRegister = mode === 'register';
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);

  const from = location.state?.from || '/';

  const updateField = (field) => (event) => {
    const { value } = event.target;
    setValues((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => (previous[field] ? { ...previous, [field]: null } : previous));
    if (formError) setFormError(null);
  };

  const validate = () => {
    const nextErrors = {};
    if (isRegister) {
      const nameError = validateName(values.name);
      if (nameError) nextErrors.name = nameError;
    }
    const emailError = validateEmail(values.email);
    if (emailError) nextErrors.email = emailError;
    const passwordError = validatePassword(values.password);
    if (passwordError) nextErrors.password = passwordError;

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    if (!validate()) return;

    setSubmitting(true);
    setFormError(null);

    try {
      if (isRegister) {
        await register(values.name.trim(), values.email.trim(), values.password);
      } else {
        await login(values.email.trim(), values.password);
      }
      navigate(from, { replace: true });
    } catch (error) {
      if (error.fields) {
        const serverErrors = mapServerFields(error.fields);
        if (Object.keys(serverErrors).length) setErrors((previous) => ({ ...previous, ...serverErrors }));
      }
      setFormError(error.message || 'Не удалось выполнить вход. Попробуйте ещё раз.');
      setSubmitting(false);
    }
  };

  const fillDemo = () => {
    setValues({ name: '', email: DEMO_ACCOUNT.email, password: DEMO_ACCOUNT.password });
    setErrors({});
    setFormError(null);
  };

  const handleResetDemo = async () => {
    setDemoBusy(true);
    try {
      await resetDemoData();
      fillDemo();
    } catch (error) {
      setFormError(error.message || 'Не удалось сбросить данные');
    } finally {
      setDemoBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-layout">
        <div className="auth-intro">
          <div className="auth-brand">
            <img className="brand-logo" src={logoUrl} alt="" width="32" height="32" />
            <span className="brand-name">Заметки</span>
          </div>

          <h1 className="auth-heading">Все заметки в одном месте</h1>
          <p className="auth-subtitle">
            Сохраняйте конспекты, идеи и списки. Находите нужное за секунды — с категориями, тегами
            и поиском.
          </p>

          <div className="auth-showcase" aria-hidden="true">
            {SHOWCASE_CARDS.map((card) => (
              <div className={`showcase-card ${card.className}`} key={card.title}>
                <p className="showcase-card__title">{card.title}</p>
                <p className="showcase-card__preview">{card.preview}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="auth-card">
          <h2 className="auth-card__title">{isRegister ? 'Регистрация' : 'Вход в аккаунт'}</h2>
          <p className="auth-card__subtitle">
            {isRegister ? 'Создайте аккаунт, чтобы хранить заметки' : 'Введите e-mail и пароль'}
          </p>

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            {formError ? (
              <div className="auth-form__error">
                <ErrorBanner message={formError} />
              </div>
            ) : null}

            {isRegister ? (
              <div className="field">
                <label className="field__label" htmlFor="name">
                  Имя
                </label>
                <input
                  id="name"
                  name="name"
                  className={`field__input${errors.name ? ' field__input--error' : ''}`}
                  type="text"
                  value={values.name}
                  onChange={updateField('name')}
                  placeholder="Как к вам обращаться"
                  autoComplete="name"
                  maxLength={80}
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? 'name-error' : undefined}
                />
                {errors.name ? (
                  <span className="field__error" id="name-error" role="alert">
                    {errors.name}
                  </span>
                ) : null}
              </div>
            ) : null}

            <div className="field">
              <label className="field__label" htmlFor="email">
                E-mail
              </label>
              <input
                id="email"
                name="email"
                className={`field__input${errors.email ? ' field__input--error' : ''}`}
                type="email"
                value={values.email}
                onChange={updateField('email')}
                placeholder="you@example.com"
                autoComplete="email"
                inputMode="email"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'email-error' : undefined}
              />
              {errors.email ? (
                <span className="field__error" id="email-error" role="alert">
                  {errors.email}
                </span>
              ) : null}
            </div>

            <div className="field">
              <label className="field__label" htmlFor="password">
                Пароль
              </label>
              <div className="field__password">
                <input
                  id="password"
                  name="password"
                  className={`field__input${errors.password ? ' field__input--error' : ''}`}
                  type={showPassword ? 'text' : 'password'}
                  value={values.password}
                  onChange={updateField('password')}
                  placeholder="Минимум 8 символов"
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={errors.password ? 'password-error' : undefined}
                />
                <button
                  type="button"
                  className="field__reveal"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-pressed={showPassword}
                >
                  {showPassword ? 'Скрыть' : 'Показать'}
                </button>
              </div>
              {errors.password ? (
                <span className="field__error" id="password-error" role="alert">
                  {errors.password}
                </span>
              ) : null}
            </div>

            <button type="submit" className="btn btn--primary auth-submit" disabled={submitting}>
              {submitting ? <span className="spinner" /> : null}
              {isRegister ? 'Зарегистрироваться' : 'Войти'}
            </button>
          </form>

          {!isRegister ? (
            <div className="auth-demo">
              <p className="auth-demo__title">Демо-доступ</p>
              <p className="auth-demo__row">
                <span className="auth-demo__label">Логин</span>
                <code>{DEMO_ACCOUNT.email}</code>
              </p>
              <p className="auth-demo__row">
                <span className="auth-demo__label">Пароль</span>
                <code>{DEMO_ACCOUNT.password}</code>
              </p>
              <div className="auth-demo__actions">
                <button type="button" className="btn btn--sm btn--ghost" onClick={fillDemo}>
                  Подставить
                </button>
                <button
                  type="button"
                  className="btn btn--sm btn--ghost"
                  onClick={handleResetDemo}
                  disabled={demoBusy}
                >
                  {demoBusy ? 'Сброс…' : 'Сбросить данные'}
                </button>
              </div>
            </div>
          ) : null}

          <p className="auth-switch">
            {isRegister ? 'Уже есть аккаунт? ' : 'Нет аккаунта? '}
            <Link className="auth-switch__link" to={isRegister ? '/login' : '/register'}>
              {isRegister ? 'Войти' : 'Зарегистрироваться'}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
