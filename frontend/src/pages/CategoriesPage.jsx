import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import { useCategories } from '../context/CategoriesContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useNoteFilter } from '../context/NoteFilterContext.jsx';
import { PageHeader } from '../components/PageHeader.jsx';
import { Icon } from '../components/Icon.jsx';
import { CategoryCard } from '../components/CategoryCard.jsx';
import { CategoryModal } from '../components/CategoryModal.jsx';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';
import { CategoryCardsSkeleton, TagCloudSkeleton } from '../components/Skeletons.jsx';
import { ErrorBanner } from '../components/ErrorBanner.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { formatNotesCount, formatRelativeDay, plural } from '../utils/format.js';

// Экран 4: категории со счётчиками и последними заметками + облако тегов.
export function CategoriesPage() {
  const navigate = useNavigate();
  const {
    categories,
    status: categoriesStatus,
    error: categoriesError,
    reload: reloadCategories,
  } = useCategories();
  const { categoryId, setCategoryId } = useNoteFilter();
  const toast = useToast();

  const [notes, setNotes] = useState(null);
  const [notesStatus, setNotesStatus] = useState('loading');
  const [notesError, setNotesError] = useState(null);
  const [tags, setTags] = useState([]);
  const [reloadKey, setReloadKey] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [deletingCategory, setDeletingCategory] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    setNotesStatus('loading');
    setNotesError(null);

    Promise.all([
      api.notes.list({}, { signal: controller.signal }),
      api.tags.list({ signal: controller.signal }),
    ])
      .then(([notesData, tagsData]) => {
        if (!active) return;
        setNotes(Array.isArray(notesData?.items) ? notesData.items : []);
        setTags(Array.isArray(tagsData) ? tagsData : []);
        setNotesStatus('ready');
      })
      .catch((requestError) => {
        if (!active || requestError.name === 'AbortError') return;
        if (requestError.status === 401) return;
        setNotesError(requestError);
        setNotesStatus('error');
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [reloadKey]);

  // Группируем заметки по категориям: нужны 2 последних заголовка и дата изменения.
  const notesByCategory = useMemo(() => {
    const map = new Map();
    (notes || []).forEach((note) => {
      const key = note.category?.id || null;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(note);
    });
    map.forEach((list) => {
      list.sort((first, second) => new Date(second.updatedAt) - new Date(first.updatedAt));
    });
    return map;
  }, [notes]);

  const headerCount =
    categoriesStatus === 'ready' && notesStatus === 'ready'
      ? `${formatNotesCount(notes?.length ?? 0)} · ${categories.length} ${plural(categories.length, 'категория', 'категории', 'категорий')}`
      : null;

  const openCategory = useCallback(
    (category) => {
      setCategoryId(null);
      navigate(`/?category=${category.id}`);
    },
    [navigate, setCategoryId],
  );

  const openCreate = () => {
    setEditingCategory(null);
    setModalOpen(true);
  };

  const openEdit = (category) => {
    setEditingCategory(category);
    setModalOpen(true);
  };

  const handleSaved = () => {
    setModalOpen(false);
    setEditingCategory(null);
    reloadCategories();
    setReloadKey((key) => key + 1);
  };

  const requestDelete = (category) => {
    setModalOpen(false);
    setDeletingCategory(category);
  };

  const confirmDelete = async () => {
    if (!deletingCategory) return;
    setDeleting(true);
    try {
      await api.categories.remove(deletingCategory.id);
      toast.success('Категория удалена');
      if (categoryId === deletingCategory.id) setCategoryId(null);
      setDeletingCategory(null);
      reloadCategories();
      setReloadKey((key) => key + 1);
    } catch (error) {
      toast.error(error.message || 'Не удалось удалить категорию');
      setDeletingCategory(null);
    } finally {
      setDeleting(false);
    }
  };

  const retryAll = () => {
    setReloadKey((key) => key + 1);
    reloadCategories();
  };

  return (
    <div className="page">
      <PageHeader title="Категории" count={headerCount}>
        <button type="button" className="btn btn--primary" onClick={openCreate}>
          <Icon name="plus" size={16} strokeWidth={2} />
          Новая категория
        </button>
      </PageHeader>

      {categoriesStatus === 'error' ? (
        <ErrorBanner
          message={categoriesError?.message || 'Не удалось загрузить категории.'}
          onRetry={retryAll}
        />
      ) : null}

      {notesStatus === 'error' ? (
        <ErrorBanner
          message={notesError?.message || 'Не удалось загрузить последние заметки.'}
          onRetry={() => setReloadKey((key) => key + 1)}
        />
      ) : null}

      {categoriesStatus === 'loading' || notesStatus === 'loading' ? (
        <>
          <CategoryCardsSkeleton count={4} />
          <TagCloudSkeleton />
        </>
      ) : null}

      {categoriesStatus === 'ready' && notesStatus !== 'loading' ? (
        categories.length === 0 ? (
          <EmptyState
            icon="folder"
            title="Пока нет категорий"
            description="Создайте категории, чтобы разложить заметки по темам — учёба, личное, покупки, идеи."
            actions={
              <button type="button" className="btn btn--primary" onClick={openCreate}>
                <Icon name="plus" size={16} strokeWidth={2} />
                Новая категория
              </button>
            }
          />
        ) : (
          <div className="categories-grid">
            {categories.map((category) => {
              const categoryNotes = notesByCategory.get(category.id) || [];
              const lastUpdated = categoryNotes[0]?.updatedAt || null;
              const meta = lastUpdated ? `изменено ${formatRelativeDay(lastUpdated)}` : null;
              return (
                <CategoryCard
                  key={category.id}
                  category={category}
                  meta={meta}
                  lastTitles={categoryNotes.slice(0, 2).map((note) => note.title)}
                  remaining={Math.max(0, (category.count || 0) - Math.min(2, categoryNotes.length))}
                  onOpen={() => openCategory(category)}
                  onEdit={() => openEdit(category)}
                />
              );
            })}
          </div>
        )
      ) : null}

      {categoriesStatus === 'ready' && tags.length > 0 ? (
        <section className="tags-section">
          <h2 className="tags-section__title">Теги</h2>
          <div className="tag-cloud">
            {tags.map((tag) => (
              <span className="tag-pill" key={tag.name}>
                #{tag.name}
                <span className="tag-pill__count">{tag.count}</span>
              </span>
            ))}
          </div>
        </section>
      ) : null}

      {modalOpen ? (
        <CategoryModal
          category={editingCategory}
          onClose={() => {
            setModalOpen(false);
            setEditingCategory(null);
          }}
          onSaved={handleSaved}
          onDelete={editingCategory ? requestDelete : undefined}
        />
      ) : null}

      {deletingCategory ? (
        <ConfirmDialog
          title="Удалить категорию?"
          message={`Заметки категории «${deletingCategory.name}» останутся без категории. Это действие нельзя отменить.`}
          confirmLabel="Удалить"
          loading={deleting}
          onConfirm={confirmDelete}
          onClose={() => {
            if (!deleting) setDeletingCategory(null);
          }}
        />
      ) : null}
    </div>
  );
}
