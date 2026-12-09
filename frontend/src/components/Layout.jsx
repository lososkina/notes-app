import { useEffect } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Icon } from './Icon.jsx';
import { Sidebar } from './Sidebar.jsx';
import { MobileHeader } from './MobileHeader.jsx';
import { MobileTabBar } from './MobileTabBar.jsx';

// Общий каркас авторизованной части: сайдбар на десктопе, шапка+таббар+FAB на мобильном.
export function Layout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="app-shell">
      <Sidebar />

      <div className="app-column">
        <MobileHeader />
        <main className="app-main">
          <Outlet />
        </main>
      </div>

      <MobileTabBar />

      {pathname === '/' ? (
        <button
          type="button"
          className="fab"
          onClick={() => navigate('/notes/new')}
          aria-label="Новая заметка"
        >
          <Icon name="plus" size={24} strokeWidth={2} />
        </button>
      ) : null}
    </div>
  );
}
