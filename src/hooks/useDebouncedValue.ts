import { useEffect, useState } from 'react';

/**
 * Delay a fast-changing value (search text, sliders) so the database is not queried
 * on every keystroke. Returns the previous value until the delay has passed.
 */
export function useDebouncedValue<T>(value: T, delayMs = 250): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
