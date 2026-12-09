import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { useCategories } from '../context/CategoriesContext.jsx';
import { useNoteFilter } from '../context/NoteFilterContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Icon } from '../components/Icon.jsx';
import { CategorySelect } from '../components/CategorySelect.jsx';
import { PageHeader } from '../components/PageHeader.jsx';
import { SearchInput } from '../components/SearchInput.jsx';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';
import { ErrorBanner } from '../components/ErrorBanner.jsx';
import { ImageDialog } from '../components/ImageDialog.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { Skeleton } from '../components/Skeletons.jsx';
import { formatDateTime, formatNotesCount } from '../utils/format.js';
import { bodyTextLength, normalizeBodyHtml } from '../utils/richText.js';
import {
  NOTE_BODY_MAX,
  NOTE_TITLE_MAX,
  TAGS_MAX_COUNT,
  TAG_MAX_LENGTH,
  parseTagInput,
  validateNoteTitle,
} from '../utils/validation.js';

const EMPTY_FORM = { title: '', body: '', categoryId: null, tags: [], pinned: false };
const AUTOSAVE_DELAY = 900;

function noteToForm(note) {
  return {
    title: note.title || '',
    body: note.body || '',
    categoryId: note.category?.id || null,
    tags: Array.isArray(note.tags) ? note.tags : [],
    pinned: Boolean(note.pinned),
  };
}

function formKey(form) {
  return JSON.stringify({
    title: form.title,
    body: form.body,
    categoryId: form.categoryId || null,
    tags: form.tags,
    pinned: form.pinned,
  });
}

function readActiveFormats() {
  const state = { bold: false, italic: false, underline: false, list: false };
  try {
    state.bold = document.queryCommandState('bold');
    state.italic = document.queryCommandState('italic');
    state.underline = document.queryCommandState('underline');
    state.list = document.queryCommandState('insertUnorderedList');
  } catch {
    /* queryCommandState может быть недоступен — оставляем false */
  }
  return state;
}

function buildPayload(form) {
  return {
    title: form.title.trim(),
    body: form.body,
    categoryId: form.categoryId || null,
    tags: form.tags,
    pinned: form.pinned,
  };
}

function EditorSkeleton() {
  return (
    <div className="page">
      <Skeleton width={240} height={13} />
      <div className="skeleton-card" style={{ minHeight: 480, padding: 32 }}>
        <Skeleton width="46%" height={24} />
        <div style={{ display: 'flex', gap: 12, marginTop: 24 }}>
          <Skeleton width={180} height={40} radius={10} />
          <Skeleton width={96} height={28} radius={999} />
          <Skeleton width={96} height={28} radius={999} />
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 24 }}>
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} width={32} height={32} radius={8} />
          ))}
        </div>
        <div style={{ marginTop: 28 }}>
          {[100, 94, 97, 88, 76].map((width, index) => (
            <Skeleton key={index} width={`${width}%`} height={13} style={{ marginTop: 12 }} />
          ))}
        </div>
      </div>
    </div>
  );
}

// Экран 3: редактор заметки (создание и редактирование), автосохранение существующих заметок.
export function EditorPage() {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();
  const toast = useToast();
  const { categories, reload: reloadCategories } = useCategories();
  const { setQuery } = useNoteFilter();

  const [note, setNote] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [savedKey, setSavedKey] = useState(formKey(EMPTY_FORM));
  const [loadStatus, setLoadStatus] = useState(isNew ? 'ready' : 'loading');
  const [loadError, setLoadError] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [titleError, setTitleError] = useState(null);
  const [saveStatus, setSaveStatus] = useState(isNew ? 'draft' : 'saved');
  const [manualSaving, setManualSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [tagInput, setTagInput] = useState('');
  const [activeFormats, setActiveFormats] = useState({ bold: false, italic: false, underline: false, list: false });
  const [imageDialogOpen, setImageDialogOpen] = useState(false);
  const savedRangeRef = useRef(null);
  const [totalNotes, setTotalNotes] = useState(null);
  const [headerQuery, setHeaderQuery] = useState('');

  const formRef = useRef(form);
  const savePromiseRef = useRef(null);
  const titleInputRef = useRef(null);
  const bodyRef = useRef(null);

  useEffect(() => {
    formRef.current = form;
  }, [form]);

  // Загрузка существующей заметки (для /notes/new данных нет).
  useEffect(() => {
    if (isNew) {
      setNote(null);
      setForm(EMPTY_FORM);
      setSavedKey(formKey(EMPTY_FORM));
      setLoadStatus('ready');
      setLoadError(null);
      setNotFound(false);
      setSaveStatus('draft');
      return undefined;
    }

    const controller = new AbortController();
    let active = true;
    setLoadStatus('loading');
    setLoadError(null);
    setNotFound(false);

    api.notes
      .get(id, { signal: controller.signal })
      .then((data) => {
        if (!active) return;
        const nextForm = noteToForm(data);
        setNote(data);
        setForm(nextForm);
        setSavedKey(formKey(nextForm));
        setSaveStatus('saved');
        setLoadStatus('ready');
      })
      .catch((requestError) => {
        if (!active || requestError.name === 'AbortError') return;
        if (requestError.status === 401) return;
        if (requestError.status === 404) {
          setNotFound(true);
          setLoadStatus('ready');
          return;
        }
        setLoadError(requestError);
        setLoadStatus('error');
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [id, isNew, reloadKey]);

  // Счётчик в шапке раздела: общее число неудалённых заметок.
  useEffect(() => {
    const controller = new AbortController();
    api.notes
      .list({}, { signal: controller.signal })
      .then((data) => {
        setTotalNotes(typeof data?.total === 'number' ? data.total : null);
      })
      .catch(() => {
        /* счётчик не критичен для работы редактора */
      });
    return () => controller.abort();
  }, [id, reloadKey]);

  const submitHeaderSearch = () => {
    setQuery(headerQuery.trim());
    navigate('/');
  };

  const updateForm = useCallback(
    (field, value) => {
      setForm((previous) => ({ ...previous, [field]: value }));
      if (!isNew) {
        setSaveStatus((previous) => (previous === 'saving' ? previous : 'dirty'));
      }
      if (field === 'title') setTitleError(null);
    },
    [isNew],
  );

  // Сохранение существующей заметки (PATCH). Автосохранение и кнопка используют один путь.
  const persistNote = useCallback(
    (payload, snapshotKey, source = 'auto') => {
      if (savePromiseRef.current) return savePromiseRef.current;

      const run = (async () => {
        setSaveStatus('saving');
        try {
          const updated = await api.notes.update(id, payload);
          setNote(updated);
          setSavedKey(snapshotKey);
          if (formKey(formRef.current) === snapshotKey) {
            setSaveStatus('saved');
          } else {
            setSaveStatus('dirty');
          }
          reloadCategories();
          return updated;
        } catch (requestError) {
          if (requestError.status !== 401) {
            setSaveStatus('error');
            if (source === 'manual') {
              toast.error(requestError.message || 'Не удалось сохранить изменения');
            }
          }
          return null;
        } finally {
          savePromiseRef.current = null;
        }
      })();

      savePromiseRef.current = run;
      return run;
    },
    [id, reloadCategories, toast],
  );

  // contenteditable: по умолчанию браузер вставляет <div>, нам нужны абзацы <p>.
  useEffect(() => {
    try {
      document.execCommand('defaultParagraphSeparator', false, 'p');
    } catch {
      /* старые браузеры — не критично */
    }
  }, []);

  // Записываем HTML в редактор только при загрузке заметки или смене маршрута,
  // чтобы React не сбрасывал курсор при каждом нажатии.
  useEffect(() => {
    const editor = bodyRef.current;
    if (!editor) return;
    const html = normalizeBodyHtml(formRef.current.body);
    if (editor.innerHTML !== html) editor.innerHTML = html;
  }, [id, loadStatus, reloadKey]);

  // Автосохранение: через 900 мс после последнего изменения существующей заметки.
  useEffect(() => {
    if (isNew || loadStatus !== 'ready') return undefined;
    if (formKey(form) === savedKey) return undefined;
    if (!form.title.trim() || form.title.trim().length > NOTE_TITLE_MAX) return undefined;
    if (savePromiseRef.current) return undefined;

    const timer = setTimeout(() => {
      const snapshot = formRef.current;
      persistNote(buildPayload(snapshot), formKey(snapshot), 'auto');
    }, AUTOSAVE_DELAY);

    return () => clearTimeout(timer);
  }, [form, savedKey, isNew, loadStatus, persistNote]);

  const handleSave = async () => {
    const validationError = validateNoteTitle(formRef.current.title);
    if (validationError) {
      setTitleError(validationError);
      titleInputRef.current?.focus();
      return;
    }
    const bodyText = bodyTextLength(bodyRef.current?.innerHTML ?? '');
    if (bodyText > NOTE_BODY_MAX) {
      toast.error(`Текст заметки не длиннее ${NOTE_BODY_MAX} символов`);
      return;
    }

    setManualSaving(true);
    try {
      if (isNew) {
        const created = await api.notes.create(buildPayload(formRef.current));
        toast.success('Заметка создана');
        reloadCategories();
        // после создания возвращаемся к списку заметок, а не остаёмся в редакторе
        navigate('/', { replace: true });
        return;
      }

      if (savePromiseRef.current) await savePromiseRef.current;

      const updated = await persistNote(
        buildPayload(formRef.current),
        formKey(formRef.current),
        'manual',
      );
      if (updated) toast.success('Изменения сохранены');
    } catch (error) {
      if (error.status !== 401) toast.error(error.message || 'Не удалось сохранить заметку');
    } finally {
      setManualSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await api.notes.remove(id);
      toast.success('Заметка перемещена в корзину');
      reloadCategories();
      navigate('/');
    } catch (error) {
      if (error.status !== 401) toast.error(error.message || 'Не удалось удалить заметку');
      setDeleting(false);
      setDeleteOpen(false);
    }
  };

  const commitTags = (raw) => {
    const candidates = parseTagInput(raw);
    setTagInput('');
    if (!candidates.length) return;

    const next = [...formRef.current.tags];
    let errorShown = false;

    candidates.forEach((tag) => {
      if (!tag) return;
      if (tag.length > TAG_MAX_LENGTH) {
        if (!errorShown) {
          toast.error(`Тег не длиннее ${TAG_MAX_LENGTH} символов`);
          errorShown = true;
        }
        return;
      }
      if (next.length >= TAGS_MAX_COUNT) {
        if (!errorShown) {
          toast.error(`Не больше ${TAGS_MAX_COUNT} тегов на заметку`);
          errorShown = true;
        }
        return;
      }
      if (!next.includes(tag)) next.push(tag);
    });

    if (next.length !== formRef.current.tags.length) updateForm('tags', next);
  };

  const handleTagKeyDown = (event) => {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      commitTags(tagInput);
      return;
    }
    if (event.key === 'Backspace' && !tagInput && form.tags.length) {
      event.preventDefault();
      updateForm('tags', form.tags.slice(0, -1));
    }
  };

  const removeTag = (tag) => updateForm('tags', form.tags.filter((value) => value !== tag));

  const syncBody = () => {
    const editor = bodyRef.current;
    if (!editor) return;
    updateForm('body', normalizeBodyHtml(editor.innerHTML));
    setActiveFormats(readActiveFormats());
  };

  const handleBodyInput = () => syncBody();

  const handleBodyPaste = (event) => {
    // вставляем только текст: чужую разметку и стили не тащим в заметку
    event.preventDefault();
    const text = event.clipboardData?.getData('text/plain') ?? '';
    if (text) document.execCommand('insertText', false, text);
    syncBody();
  };

  const runCommand = (command, value = null) => {
    const editor = bodyRef.current;
    if (!editor) return;
    editor.focus();
    document.execCommand(command, false, value);
    syncBody();
  };

  const applyBold = () => runCommand('bold');
  const applyItalic = () => runCommand('italic');
  const applyUnderline = () => runCommand('underline');
  const applyList = () => runCommand('insertUnorderedList');

  const askUrl = (promptText) => {
    const raw = window.prompt(promptText, 'https://');
    if (!raw) return null;
    const url = raw.trim();
    if (!/^https?:\/\//i.test(url)) {
      toast.error('Адрес должен начинаться с http:// или https://');
      return null;
    }
    return url;
  };

  const applyLink = () => {
    const url = askUrl('Адрес ссылки');
    if (url) runCommand('createLink', url);
  };

  // открытие диалога: запоминаем выделение, чтобы вставить картинку в нужное место
  const applyImage = () => {
    const editor = bodyRef.current;
    const selection = document.getSelection();
    if (editor && selection && selection.rangeCount && editor.contains(selection.anchorNode)) {
      savedRangeRef.current = selection.getRangeAt(0).cloneRange();
    } else {
      savedRangeRef.current = null;
    }
    setImageDialogOpen(true);
  };

  const insertImage = (url) => {
    const editor = bodyRef.current;
    if (!editor) return;
    editor.focus();
    const selection = document.getSelection();
    if (selection) {
      selection.removeAllRanges();
      if (savedRangeRef.current) {
        selection.addRange(savedRangeRef.current);
      } else {
        const range = document.createRange();
        range.selectNodeContents(editor);
        range.collapse(false);
        selection.addRange(range);
      }
    }
    document.execCommand('insertImage', false, url);
    syncBody();
    savedRangeRef.current = null;
  };

  // Подсветка кнопок тулбара по текущему выделению.
  useEffect(() => {
    const onSelectionChange = () => {
      const editor = bodyRef.current;
      const selection = document.getSelection();
      if (!editor || !selection || !selection.anchorNode) return;
      if (!editor.contains(selection.anchorNode)) return;
      setActiveFormats(readActiveFormats());
    };
    document.addEventListener('selectionchange', onSelectionChange);
    return () => document.removeEventListener('selectionchange', onSelectionChange);
  }, []);

  const statusMeta = useMemo(() => {
    if (isNew) return { tone: 'dirty', text: 'Черновик' };
    switch (saveStatus) {
      case 'saving':
        return { tone: 'saving', text: 'Сохранение…' };
      case 'dirty':
        return { tone: 'dirty', text: 'Есть несохранённые изменения' };
      case 'error':
        return { tone: 'error', text: 'Не удалось сохранить' };
      default:
        return { tone: 'saved', text: 'Сохранено автоматически' };
    }
  }, [isNew, saveStatus]);

  const breadcrumbs = (
    <nav className="breadcrumbs" aria-label="Хлебные крошки">
      <Link to="/" className="breadcrumbs__link">
        Все заметки
      </Link>
      <span aria-hidden="true">/</span>
      <span className="breadcrumbs__current">
        {isNew ? 'Новая заметка' : form.title.trim() || 'Без названия'}
      </span>
    </nav>
  );

  if (loadStatus === 'loading') return <EditorSkeleton />;

  if (notFound) {
    return (
      <div className="page">
        {breadcrumbs}
        <EmptyState
          icon="search"
          title="Заметка не найдена"
          description="Возможно, её удалили или ссылка устарела."
          actions={
            <Link to="/" className="btn btn--primary">
              К списку заметок
            </Link>
          }
        />
      </div>
    );
  }

  if (loadStatus === 'error') {
    return (
      <div className="page">
        {breadcrumbs}
        <ErrorBanner
          message={loadError?.message || 'Не удалось загрузить заметку.'}
          onRetry={() => setReloadKey((key) => key + 1)}
        />
      </div>
    );
  }

  return (
    <div className="page">
      <div className="editor-topbar">
        <PageHeader
          title="Все заметки"
          count={totalNotes != null ? formatNotesCount(totalNotes) : null}
        >
          <SearchInput
            id="editor-search"
            value={headerQuery}
            onChange={setHeaderQuery}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                submitHeaderSearch();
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
      </div>

      {breadcrumbs}

      <section className="editor-card">
        <div className="editor-head">
          <input
            ref={titleInputRef}
            className={`editor-title-input${titleError ? ' editor-title-input--error' : ''}`}
            type="text"
            value={form.title}
            onChange={(event) => updateForm('title', event.target.value)}
            placeholder="Заголовок заметки"
            aria-label="Заголовок заметки"
            maxLength={NOTE_TITLE_MAX}
            aria-invalid={Boolean(titleError)}
            aria-describedby={titleError ? 'editor-title-error' : undefined}
          />

          <div className="editor-head__actions">
            {isNew ? (
              <>
                <button type="button" className="btn btn--ghost" onClick={() => navigate('/')}>
                  Отмена
                </button>
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={handleSave}
                  disabled={manualSaving}
                >
                  {manualSaving ? <span className="spinner" /> : null}
                  Сохранить
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={handleSave}
                  disabled={manualSaving}
                >
                  {manualSaving ? <span className="spinner" /> : null}
                  Сохранить
                </button>
                <button
                  type="button"
                  className="btn btn--ghost-danger"
                  onClick={() => setDeleteOpen(true)}
                >
                  Удалить
                </button>
              </>
            )}
          </div>

          {titleError ? (
            <span className="field__error editor-head__error" id="editor-title-error" role="alert">
              {titleError}
            </span>
          ) : null}
        </div>

        <div className="editor-meta">
          <CategorySelect
            categories={categories}
            value={form.categoryId}
            onChange={(value) => updateForm('categoryId', value)}
          />

          <div className="editor-tags">
            {form.tags.map((tag) => (
              <span className="editor-tag" key={tag}>
                #{tag}
                <button
                  type="button"
                  className="editor-tag__remove"
                  onClick={() => removeTag(tag)}
                  aria-label={`Удалить тег ${tag}`}
                >
                  <Icon name="close" size={10} />
                </button>
              </span>
            ))}
            <input
              className="editor-tag-input"
              type="text"
              value={tagInput}
              onChange={(event) => setTagInput(event.target.value)}
              onKeyDown={handleTagKeyDown}
              onBlur={() => commitTags(tagInput)}
              placeholder="Добавить тег…"
              aria-label="Добавить тег"
            />
          </div>

          <button
            type="button"
            className={`pin-toggle${form.pinned ? ' pin-toggle--active' : ''}`}
            onClick={() => updateForm('pinned', !form.pinned)}
            aria-pressed={form.pinned}
            title={form.pinned ? 'Открепить заметку' : 'Закрепить заметку'}
          >
            <Icon name="pin" size={14} />
            {form.pinned ? 'Закреплено' : 'Закрепить'}
          </button>

          {!isNew && note ? (
            <span className="editor-date">Изменено {formatDateTime(note.updatedAt)}</span>
          ) : null}

          <span className={`editor-status editor-status--${statusMeta.tone}`}>
            <span className="dot" style={{ background: 'currentColor' }} aria-hidden="true" />
            {statusMeta.text}
          </span>
        </div>

        <div className="editor-toolbar" role="toolbar" aria-label="Форматирование текста">
          <button
            type="button"
            className={`toolbar-btn${activeFormats.bold ? ' toolbar-btn--active' : ''}`}
            onMouseDown={(event) => event.preventDefault()}
            onClick={applyBold}
            title="Жирный"
            aria-label="Жирный текст"
            aria-pressed={activeFormats.bold}
          >
            B
          </button>
          <button
            type="button"
            className={`toolbar-btn toolbar-btn--italic${activeFormats.italic ? ' toolbar-btn--active' : ''}`}
            onMouseDown={(event) => event.preventDefault()}
            onClick={applyItalic}
            title="Курсив"
            aria-label="Курсив"
            aria-pressed={activeFormats.italic}
          >
            I
          </button>
          <button
            type="button"
            className={`toolbar-btn toolbar-btn--underline${activeFormats.underline ? ' toolbar-btn--active' : ''}`}
            onMouseDown={(event) => event.preventDefault()}
            onClick={applyUnderline}
            title="Подчёркнутый"
            aria-label="Подчёркнутый текст"
            aria-pressed={activeFormats.underline}
          >
            U
          </button>
          <button
            type="button"
            className={`toolbar-btn${activeFormats.list ? ' toolbar-btn--active' : ''}`}
            onMouseDown={(event) => event.preventDefault()}
            onClick={applyList}
            title="Список"
            aria-label="Маркированный список"
            aria-pressed={activeFormats.list}
          >
            <Icon name="list" size={16} />
          </button>
          <button
            type="button"
            className="toolbar-btn"
            onMouseDown={(event) => event.preventDefault()}
            onClick={applyLink}
            title="Ссылка"
            aria-label="Вставить ссылку"
          >
            <Icon name="link" size={16} />
          </button>
          <button
            type="button"
            className="toolbar-btn"
            onMouseDown={(event) => event.preventDefault()}
            onClick={applyImage}
            title="Изображение"
            aria-label="Вставить изображение"
          >
            <Icon name="image" size={16} />
          </button>
        </div>

        <div
          ref={bodyRef}
          className="editor-body"
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label="Текст заметки"
          data-placeholder="Текст заметки…"
          onInput={handleBodyInput}
          onPaste={handleBodyPaste}
          onBlur={syncBody}
        />
      </section>

      {imageDialogOpen ? (
        <ImageDialog onInsert={insertImage} onClose={() => setImageDialogOpen(false)} />
      ) : null}

      {deleteOpen ? (
        <ConfirmDialog
          title="Удалить заметку?"
          message="Заметка переместится в корзину. Восстановить её можно будет в течение 30 дней."
          confirmLabel="Удалить"
          loading={deleting}
          onConfirm={handleDelete}
          onClose={() => setDeleteOpen(false)}
        />
      ) : null}
    </div>
  );
}
