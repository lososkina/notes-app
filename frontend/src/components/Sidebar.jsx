import { Link, useLocation } from 'react-router-dom';
import { Icon } from './Icon.jsx';
import { Avatar } from './Avatar.jsx';
import { Skeleton } from './Skeletons.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCategories } from '../context/CategoriesContext.jsx';
import { useNoteFilter } from '../context/NoteFilterContext.jsx';
import { getDisplayName } from '../utils/format.js';
import logoUrl from '../assets/logo.png';

// Сайдбар 240px: логотип, навигация, категории со счётчиками, карточка пользователя.
export function Sidebar() {
  const { user } = useAuth();
  const { categories, status, reload } = useCategories();
  const { categoryId } = useNoteFilter();
  const { pathname } = useLocation();

  const isNotesActive = pathname === '/' && !categoryId;
  const isCategoriesActive = pathname === '/categories';
  const isTrashActive = pathname === '/trash';

  return (
    <aside className="sidebar">
      <Link to="/" className="sidebar__brand" aria-label="Заметки — на главную">
        <img className="brand-logo" src={logoUrl} alt="" width="32" height="32" />
        <span className="brand-name">Заметки</span>
      </Link>

      <nav className="sidebar__nav" aria-label="Основная навигация">
        <Link
          to="/"
          className={`nav-item${isNotesActive ? ' nav-item--active' : ''}`}
          aria-current={isNotesActive ? 'page' : undefined}
        >
          <Icon name="note" size={18} />
          <span>Все заметки</span>
        </Link>
        <Link
          to="/categories"
          className={`nav-item${isCategoriesActive ? ' nav-item--active' : ''}`}
          aria-current={isCategoriesActive ? 'page' : undefined}
        >
          <Icon name="folder" size={18} />
          <span>Категории</span>
        </Link>
        <Link
          to="/trash"
          className={`nav-item${isTrashActive ? ' nav-item--active' : ''}`}
          aria-current={isTrashActive ? 'page' : undefined}
        >
          <Icon name="trash" size={18} />
          <span>Корзина</span>
        </Link>
      </nav>

      <div className="sidebar__section">
        <p className="sidebar__section-title section-caption">Категории</p>

        {status === 'loading' ? (
          <div className="sidebar__skeleton" aria-hidden="true">
            {[68, 54, 72, 48].map((width, index) => (
              <Skeleton key={index} width={`${width}%`} height={12} />
            ))}
          </div>
        ) : null}

        {status === 'error' ? (
          <div className="sidebar__error">
            Не удалось загрузить категории.
            <br />
            <button type="button" className="sidebar__retry" onClick={reload}>
              Повторить
            </button>
          </div>
        ) : null}

        {status === 'ready' || (status === 'error' && categories.length) ? (
          <div className="sidebar__categories">
            {categories.map((category) => {
              const isActive = pathname === '/' && categoryId === category.id;
              return (
                <Link
                  key={category.id}
                  to={{ pathname: '/', search: `?category=${category.id}` }}
                  className={`category-link${isActive ? ' category-link--active' : ''}`}
                  aria-current={isActive ? 'page' : undefined}
                >
                  <span
                    className="dot dot--md"
                    style={{ background: category.color }}
                    aria-hidden="true"
                  />
                  <span className="category-link__name">{category.name}</span>
                  <span className="category-link__count">{category.count}</span>
                </Link>
              );
            })}
          </div>
        ) : null}
      </div>

      <Link to="/profile" className="sidebar__user">
        <Avatar user={user} />
        <span className="sidebar__user-info">
          <span className="sidebar__user-name">{getDisplayName(user)}</span>
          <span className="sidebar__user-role">{user?.email}</span>
        </span>
      </Link>
    </aside>
  );
}
