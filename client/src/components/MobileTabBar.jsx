import { NavLink } from 'react-router-dom';
import { Icon } from './Icon.jsx';

const TABS = [
  { to: '/', label: 'Главная', icon: 'home', end: true },
  { to: '/categories', label: 'Категории', icon: 'folder' },
  { to: '/trash', label: 'Корзина', icon: 'trash' },
  { to: '/profile', label: 'Профиль', icon: 'user' },
];

// Нижняя панель навигации (<768px): 4 вкладки, активная — акцентным цветом.
export function MobileTabBar() {
  return (
    <nav className="mobile-tabbar" aria-label="Нижняя навигация">
      {TABS.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={tab.end}
          className={({ isActive }) => `mobile-tabbar__item${isActive ? ' mobile-tabbar__item--active' : ''}`}
        >
          <Icon name={tab.icon} size={22} strokeWidth={1.7} />
          <span>{tab.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
