import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export function FullScreenLoader() {
  return (
    <div className="page-loader">
      <span className="spinner spinner--lg" role="status" aria-label="Загрузка" />
    </div>
  );
}

// Защищённые маршруты: без валидного токена — на /login с запоминанием адреса возврата.
export function ProtectedRoute({ children }) {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <FullScreenLoader />;

  if (status !== 'authenticated') {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    );
  }

  return children;
}

// Страницы входа/регистрации недоступны уже авторизованному пользователю.
export function PublicOnlyRoute({ children }) {
  const { status } = useAuth();

  if (status === 'loading') return <FullScreenLoader />;
  if (status === 'authenticated') return <Navigate to="/" replace />;

  return children;
}
