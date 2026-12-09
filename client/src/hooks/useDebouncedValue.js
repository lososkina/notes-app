import { useEffect, useState } from 'react';

// Отложенное значение: нужно для поиска, чтобы не ходить в API на каждую букву.
export function useDebouncedValue(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}
