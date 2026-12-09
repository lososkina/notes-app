import { createContext, useCallback, useContext, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

const NoteFilterContext = createContext(null);

// Общий фильтр главной: категория, поисковая строка и режим «только закреплённые».
// Источник правды — URL: после F5, «назад» и по прямой ссылке фильтр не теряется.
export function NoteFilterProvider({ children }) {
  const [searchParams, setSearchParams] = useSearchParams();

  const categoryId = searchParams.get('category') || null;
  const query = searchParams.get('q') || '';
  const pinnedOnly = searchParams.get('pinned') === '1';

  const update = useCallback(
    (patch) => {
      const next = new URLSearchParams(searchParams);
      Object.entries(patch).forEach(([key, value]) => {
        if (value === null || value === undefined || value === '' || value === false) next.delete(key);
        else next.set(key, value === true ? '1' : String(value));
      });
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const setCategoryId = useCallback((value) => update({ category: value }), [update]);
  const setQuery = useCallback((value) => update({ q: value }), [update]);
  const setPinnedOnly = useCallback((value) => update({ pinned: value }), [update]);
  const reset = useCallback(() => {
    setSearchParams(new URLSearchParams(), { replace: true });
  }, [setSearchParams]);
  const togglePinnedOnly = useCallback(() => update({ pinned: !pinnedOnly }), [update, pinnedOnly]);

  const value = useMemo(
    () => ({
      categoryId,
      setCategoryId,
      query,
      setQuery,
      pinnedOnly,
      setPinnedOnly,
      togglePinnedOnly,
      reset,
    }),
    [categoryId, pinnedOnly, query, reset, setCategoryId, setPinnedOnly, setQuery, togglePinnedOnly],
  );

  return <NoteFilterContext.Provider value={value}>{children}</NoteFilterContext.Provider>;
}

export function useNoteFilter() {
  const context = useContext(NoteFilterContext);
  if (!context) throw new Error('useNoteFilter должен использоваться внутри NoteFilterProvider');
  return context;
}
