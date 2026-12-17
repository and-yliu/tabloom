import { useEffect, useState } from 'react';

export function useBreakValue<T>(
  load: () => Promise<T>,
  subscribe: (update: (value: T) => void) => () => void,
  onError: (message: string) => void,
) {
  const [value, setValue] = useState<T>();
  useEffect(() => {
    let changed = false;
    const unsubscribe = subscribe(next => {
      changed = true;
      setValue(next);
    });
    void load().then(next => {
      if (!changed) setValue(next);
    }, error => { if (!changed) onError(String(error)); });
    return () => { changed = true; unsubscribe(); };
  }, [load, subscribe, onError]);
  return value;
}
