// Верхняя строка страницы: заголовок со счётчиком + действия (поиск, кнопка).
// На мобильном заголовок скрыт (он живёт в мобильной шапке), действия остаются.
export function PageHeader({ title, count, children }) {
  return (
    <header className="page-header">
      <div className="page-header__titles">
        <h1 className="page-header__title">{title}</h1>
        {count ? <span className="page-header__count">{count}</span> : null}
      </div>
      {children ? <div className="page-header__actions">{children}</div> : null}
    </header>
  );
}
