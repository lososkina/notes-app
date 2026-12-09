import { getInitials } from '../utils/format.js';

// Круглый аватар с инициалами (по макету — без фотографий).
export function Avatar({ user, size = 'sm', className = '' }) {
  const sizeClass = size === 'sm' ? '' : ` avatar--${size}`;
  return <span className={`avatar${sizeClass} ${className}`.trim()}>{getInitials(user?.name, user?.email)}</span>;
}
