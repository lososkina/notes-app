import { Link, useLocation } from 'react-router-dom';
import { Avatar } from './Avatar.jsx';
import { useAuth } from '../context/AuthContext.jsx';

// Заголовок мобильного экрана: название раздела (на главной — «Заметки») и аватар.
function getTitle(pathname) {
  if (pathname === '/') return 'Заметки';
  if (pathname === '/categories') return 'Категории';
  if (pathname === '/trash') return 'Корзина';
  if (pathname === '/profile') return 'Профиль';
  if (pathname === '/notes/new') return 'Новая заметка';
  if (pathname.startsWith('/notes/')) return 'Заметка';
  return 'Заметки';
}

export function MobileHeader() {
  const { user } = useAuth();
  const { pathname } = useLocation();

  return (
    <header className="mobile-header">
      <span className="mobile-header__title">{getTitle(pathname)}</span>
      <Link to="/profile" className="mobile-header__avatar" aria-label="Профиль">
        <Avatar user={user} />
      </Link>
    </header>
  );
}
