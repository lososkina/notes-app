import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api/client.js';

const CategoriesContext = createContext(null);

// Категории нужны сайдбару, чипам, селекту в редакторе и странице «Категории» —
// держим один запрос на всё приложение и умеем перезагружать счётчики.
export function CategoriesProvider({ children }) {
  const [categories, setCategories] = useState([]);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const list = await api.categories.list();
      setCategories(Array.isArray(list) ? list : []);
      setStatus('ready');
    } catch (requestError) {
      if (requestError.status === 401) return; // глобальный обработчик разлогинит
      setError(requestError);
      setStatus((previous) => (previous === 'ready' ? 'ready' : 'error'));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const value = useMemo(
    () => ({
      categories,
      status,
      error,
      reload: load,
    }),
    [categories, status, error, load],
  );

  return <CategoriesContext.Provider value={value}>{children}</CategoriesContext.Provider>;
}

export function useCategories() {
  const context = useContext(CategoriesContext);
  if (!context) throw new Error('useCategories должен использоваться внутри CategoriesProvider');
  return context;
}
