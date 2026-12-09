import { useAuth } from '../context/AuthContext.jsx';
import { getDisplayName } from '../utils/format.js';
import { Avatar } from '../components/Avatar.jsx';
import { PageHeader } from '../components/PageHeader.jsx';
import { Icon } from '../components/Icon.jsx';

// Профиль: данные пользователя и выход (вкладка «Профиль» в мобильной навигации).
export function ProfilePage() {
  const { user, logout } = useAuth();

  return (
    <div className="page">
      <PageHeader title="Профиль" />

      <div className="profile-card">
        <Avatar user={user} size="lg" />
        <div className="profile-card__info">
          <p className="profile-card__name">{getDisplayName(user)}</p>
          <p className="profile-card__email">{user?.email}</p>
          <p className="profile-card__role">Студентка</p>
        </div>
      </div>

      <div className="profile-actions">
        <button type="button" className="btn btn--ghost-danger" onClick={logout}>
          <Icon name="logout" size={16} />
          Выйти из аккаунта
        </button>
      </div>
    </div>
  );
}
