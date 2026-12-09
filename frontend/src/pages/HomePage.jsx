import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import { useCategories } from '../context/CategoriesContext.jsx';
import { useNoteFilter } from '../context/NoteFilterContext.jsx';
import { useDebouncedValue } from '../hooks/useDebouncedValue.js';
import { PageHeader } from '../components/PageHeader.jsx';
import { SearchInput } from '../components/SearchInput.jsx';
import { Icon } from '../components/Icon.jsx';
import { NoteCard } from '../components/NoteCard.jsx';
import { PinnedNoteCard } from '../components/PinnedNoteCard.jsx';
import { NotesGridSkeleton, PinnedGridSkeleton } from '../components/Skeletons.jsx';
import { ErrorBanner } from '../components/ErrorBanner.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { formatNotesCount } from '../utils/format.js';

// Экран 6: главная после гипотезы — фильтр по категориям, закреплённые, сетка карточек.
export function HomePage() {
  const navigate = useNavigate();
  const { categories } = useCategories();
  const {
    categoryId,
    setCategoryId,
    query,
    setQuery,
    pinnedOnly,
    togglePinnedOnly,
    reset,
  } = useNoteFilter();
  const debouncedQuery = useDebouncedValue(query, 300);

  const [notes, setNotes] = useState(null);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const fetchNotes = useCallback(
    (signal) =>
      api.notes.list(
        {
          categoryId: categoryId || undefined,
          q: debouncedQuery.trim() || undefined,
          pinned: pinnedOnly ? 1 : undefined,
        },
        { signal },
      ),
    [categoryId, debouncedQuery, pinnedOnly],
  );

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    setStatus('loading');
    setError(null);

    fetchNotes(controller.signal)
      .then((data) => {
        if (!active) return;
        setNotes({
          items: Array.isArray(data?.items) ? data.items : [],
          total: typeof data?.total === 'number' ? data.total : 0,
        });
        setStatus('ready');
      })
      .catch((requestError) => {
        if (!active || requestError.name === 'AbortError') return;
        if (requestError.status === 401) return; // уводит глобальный обработчик 401
        setError(requestError);
        setStatus('error');
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [fetchNotes, reloadKey]);

  const items = notes?.items || [];
  const pinned = useMemo(() => items.filter((note) => note.pinned), [items]);
  const others = useMemo(() => items.filter((note) => !note.pinned), [items]);
  const total = notes?.total ?? 0;
  const isFiltering = Boolean(categoryId || debouncedQuery.trim() || pinnedOnly);
  const activeCategory = categories.find((category) => category.id === categoryId);
  const title = pinnedOnly
    ? 'Закреплённые'
    : debouncedQuery.trim()
      ? 'Результаты поиска'
      : activeCategory?.name || 'Все заметки';

  const retry = () => setReloadKey((key) => key + 1);

  return (
    <div className="page">
      <PageHeader title={title} count={status === 'ready' ? formatNotesCount(total) : null}>
        <SearchInput
          value={query}
          onChange={setQuery}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && query) {
              event.preventDefault();
              setQuery('');
            }
          }}
        />
        <button
          type="button"
          className="btn btn--primary page-header__action--hide-mobile"
          onClick={() => navigate('/notes/new')}
        >
          <Icon name="plus" size={16} strokeWidth={2} />
          Новая заметка
        </button>
      </PageHeader>

      <div className="chips" role="group" aria-label="Фильтр по категориям">
        <button
          type="button"
          className={`chip${!categoryId ? ' chip--active' : ''}`}
          onClick={() => setCategoryId(null)}
          aria-pressed={!categoryId}
        >
          Все
        </button>
        {categories.map((category) => {
          const isActive = categoryId === category.id;
          return (
            <button
              key={category.id}
              type="button"
              className={`chip${isActive ? ' chip--active' : ''}`}
              onClick={() => setCategoryId(isActive ? null : category.id)}
              aria-pressed={isActive}
            >
              <span className="chip__dot" style={{ background: category.color }} aria-hidden="true" />
              {category.name}
            </button>
          );
        })}
      </div>

      {status === 'error' ? (
        <ErrorBanner message={error?.message || 'Не удалось загрузить заметки.'} onRetry={retry} />
      ) : null}

      {status === 'loading' ? (
        <>
          <PinnedGridSkeleton count={2} />
          <NotesGridSkeleton count={3} />
        </>
      ) : null}

      {status === 'ready' && total === 0 ? (
        isFiltering ? (
          <EmptyState
            icon="search"
            title="Ничего не найдено"
            description="Попробуйте изменить категорию или поисковый запрос."
            actions={
              <button type="button" className="btn btn--ghost" onClick={reset}>
                Сбросить фильтры
              </button>
            }
          />
        ) : (
          <EmptyState
            title="Пока нет заметок"
            description="Создайте первую заметку — конспект, идею или список. Их можно разложить по категориям и тегам."
            actions={
              <button type="button" className="btn btn--primary" onClick={() => navigate('/notes/new')}>
                <Icon name="plus" size={16} strokeWidth={2} />
                Создать заметку
              </button>
            }
          />
        )
      ) : null}

      {status === 'ready' && total > 0 ? (
        <>
          {pinned.length ? (
            <section className="home-section">
              <button
                type="button"
                className={`home-section__caption section-caption${pinnedOnly ? ' home-section__caption--active' : ''}`}
                onClick={togglePinnedOnly}
                aria-pressed={pinnedOnly}
                title={pinnedOnly ? 'Показать все заметки' : 'Показать только закреплённые'}
              >
                Закреплённые
              </button>
              <div className="pinned-grid">
                {pinned.map((note) => (
                  <PinnedNoteCard key={note.id} note={note} />
                ))}
              </div>
            </section>
          ) : null}

          {others.length ? (
            <section className="home-section home-section--others">
              <h2 className="section-caption">Остальные</h2>
              <div className="notes-grid">
                {others.map((note) => (
                  <NoteCard key={note.id} note={note} />
                ))}
              </div>
            </section>
          ) : null}

          {pinnedOnly && !pinned.length ? (
            <EmptyState
              icon="pin"
              title="Нет закреплённых заметок"
              description="Закрепить заметку можно в редакторе — она всегда будет наверху."
              actions={
                <button type="button" className="btn btn--ghost" onClick={togglePinnedOnly}>
                  Показать все заметки
                </button>
              }
            />
          ) : null}
        </>
      ) : null}
    </div>
  );
}
