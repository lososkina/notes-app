import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="page">
      <div className="not-found">
        <div style={{ textAlign: 'center' }}>
          <p className="not-found__code" aria-hidden="true">404</p>
          <h1 className="not-found__title">Страница не найдена</h1>
          <p className="not-found__text">Такой страницы нет или она была перемещена.</p>
          <div className="not-found__actions">
            <Link to="/" className="btn btn--primary">
              На главную
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
