import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import { useCategories } from '../context/CategoriesContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { PageHeader } from '../components/PageHeader.jsx';
import { Icon } from '../components/Icon.jsx';
import { NoteRow } from '../components/NoteRow.jsx';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';
import { ListRowsSkeleton } from '../components/Skeletons.jsx';
import { ErrorBanner } from '../components/ErrorBanner.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { formatDate, formatNotesCount } from '../utils/format.js';

// Экран 5: корзина — восстановление, окончательное удаление, очистка.
export function TrashPage() {
  const toast = useToast();
  const { reload: reloadCategories } = useCategories();

  const [state, setState] = useState({ items: [], total: 0 });
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [busyId, setBusyId] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    setStatus('loading');
    setError(null);

    api.notes
      .list({ trash: 1 }, { signal: controller.signal })
      .then((data) => {
        if (!active) return;
        setState({
          items: Array.isArray(data?.items) ? data.items : [],
          total: typeof data?.total === 'number' ? data.total : 0,
        });
        setStatus('ready');
      })
      .catch((requestError) => {
        if (!active || requestError.name === 'AbortError') return;
        if (requestError.status === 401) return;
        setError(requestError);
        setStatus('error');
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [reloadKey]);

  const removeFromState = (noteId) => {
    setState((previous) => ({
      items: previous.items.filter((note) => note.id !== noteId),
      total: Math.max(0, previous.total - 1),
    }));
  };

  const handleRestore = async (note) => {
    setBusyId(note.id);
    try {
      await api.notes.restore(note.id);
      removeFromState(note.id);
      reloadCategories();
      toast.success('Заметка восстановлена');
    } catch (requestError) {
      if (requestError.status !== 401) toast.error(requestError.message || 'Не удалось восстановить заметку');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirm = async () => {
    if (!confirm) return;
    setConfirmLoading(true);
    try {
      if (confirm.type === 'clear') {
        await api.notes.clearTrash();
        setState({ items: [], total: 0 });
        toast.success('Корзина очищена');
      } else {
        await api.notes.hardRemove(confirm.note.id);
        removeFromState(confirm.note.id);
        toast.success('Заметка удалена навсегда');
      }
      reloadCategories();
      setConfirm(null);
    } catch (requestError) {
      if (requestError.status !== 401) toast.error(requestError.message || 'Не удалось удалить заметку');
    } finally {
      setConfirmLoading(false);
    }
  };

  const isEmpty = status === 'ready' && state.items.length === 0;

  return (
    <div className="page">
      <PageHeader title="Корзина" count={status === 'ready' ? formatNotesCount(state.total) : null}>
        <button
          type="button"
          className="btn btn--ghost-danger"
          onClick={() => setConfirm({ type: 'clear' })}
          disabled={status !== 'ready' || state.items.length === 0}
        >
          Очистить корзину
        </button>
      </PageHeader>

      <div className="banner banner--info">
        <span className="banner__icon" aria-hidden="true">
          <Icon name="info" size={18} />
        </span>
        <span className="banner__text">Удалённые заметки хранятся 30 дней, затем удаляются навсегда.</span>
      </div>

      {status === 'error' ? (
        <ErrorBanner
          message={error?.message || 'Не удалось загрузить корзину.'}
          onRetry={() => setReloadKey((key) => key + 1)}
        />
      ) : null}

      {status === 'loading' ? <ListRowsSkeleton count={3} /> : null}

      {isEmpty ? (
        <EmptyState
          icon="trash"
          title="Корзина пуста"
          description="Здесь появятся заметки, которые вы удалите. Их можно восстановить в течение 30 дней."
        />
      ) : null}

      {status === 'ready' && state.items.length > 0 ? (
        <div className="list-rows">
          {state.items.map((note) => (
            <NoteRow
              key={note.id}
              note={note}
              busy={busyId === note.id}
              meta={`Удалено ${formatDate(note.deletedAt)}`}
              actions={
                <>
                  <button
                    type="button"
                    className="btn btn--sm btn--ghost-accent"
                    onClick={() => handleRestore(note)}
                    disabled={busyId === note.id}
                  >
                    {busyId === note.id ? <span className="spinner" /> : null}
                    Восстановить
                  </button>
                  <button
                    type="button"
                    className="btn btn--sm btn--ghost-danger"
                    onClick={() => setConfirm({ type: 'hard', note })}
                    disabled={busyId === note.id}
                  >
                    Удалить
                  </button>
                </>
              }
            />
          ))}
        </div>
      ) : null}

      {confirm ? (
        <ConfirmDialog
          title={confirm.type === 'clear' ? 'Очистить корзину?' : 'Удалить заметку навсегда?'}
          message={
            confirm.type === 'clear'
              ? 'Все заметки из корзины будут удалены безвозвратно. Восстановить их больше не получится.'
              : `Заметка «${confirm.note.title}» будет удалена безвозвратно. Восстановить её больше не получится.`
          }
          confirmLabel={confirm.type === 'clear' ? 'Очистить' : 'Удалить навсегда'}
          loading={confirmLoading}
          onConfirm={handleConfirm}
          onClose={() => setConfirm(null)}
        />
      ) : null}
    </div>
  );
}
