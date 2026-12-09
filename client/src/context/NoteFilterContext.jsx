import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

const NoteFilterContext = createContext(null);

// Общий фильтр главной: категория, поисковая строка и режим «только закреплённые».
export function NoteFilterProvider({ children }) {
  const [searchParams] = useSearchParams();
  const [categoryId, setCategoryId] = useState(() => searchParams.get('category') || null);
  const [query, setQuery] = useState('');
  const [pinnedOnly, setPinnedOnly] = useState(false);

  const reset = useCallback(() => {
    setCategoryId(null);
    setQuery('');
    setPinnedOnly(false);
  }, []);

  const togglePinnedOnly = useCallback(() => {
    setPinnedOnly((value) => !value);
  }, []);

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
    [categoryId, query, pinnedOnly, reset, togglePinnedOnly],
  );

  return <NoteFilterContext.Provider value={value}>{children}</NoteFilterContext.Provider>;
}

export function useNoteFilter() {
  const context = useContext(NoteFilterContext);
  if (!context) throw new Error('useNoteFilter должен использоваться внутри NoteFilterProvider');
  return context;
}
