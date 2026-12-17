import { useCallback, useEffect, useId, useRef, useState } from 'react';

const STORAGE_SYNC_EVENT = 'rythuvani-storage-sync';

interface StorageSyncDetail {
  key: string;
  sourceId?: string;
}

function readLocalStorageValue<T>(key: string, fallback: T): T {
  try {
    const item = window.localStorage.getItem(key);
    if (item === null || item === 'undefined') {
      return fallback;
    }
    return JSON.parse(item) as T;
  } catch {
    return fallback;
  }
}

export function removeLocalStorageKey(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage errors gracefully
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<StorageSyncDetail>(STORAGE_SYNC_EVENT, {
        detail: { key },
      })
    );
  }
}

export function useLocalStorage<T>(key: string, initialValue: T) {
  const hookId = useId();
  const initialValueRef = useRef(initialValue);
  initialValueRef.current = initialValue;

  const [storedValue, setStoredValue] = useState<T>(() =>
    readLocalStorageValue(key, initialValue)
  );

  useEffect(() => {
    const handleCustomSync = (event: Event) => {
      const detail = (event as CustomEvent<StorageSyncDetail>).detail;
      if (!detail || detail.key !== key || detail.sourceId === hookId) return;
      setStoredValue(readLocalStorageValue(key, initialValueRef.current));
    };

    const handleNativeStorage = (event: StorageEvent) => {
      if (event.key !== key && event.key !== null) return;
      setStoredValue(readLocalStorageValue(key, initialValueRef.current));
    };

    window.addEventListener(STORAGE_SYNC_EVENT, handleCustomSync);
    window.addEventListener('storage', handleNativeStorage);
    return () => {
      window.removeEventListener(STORAGE_SYNC_EVENT, handleCustomSync);
      window.removeEventListener('storage', handleNativeStorage);
    };
  }, [hookId, key]);

  const setValue = useCallback(
    (value: T | ((prev: T) => T)) => {
      setStoredValue((prev) => {
        const nextValue = value instanceof Function ? value(prev) : value;
        try {
          if (nextValue === undefined) {
            window.localStorage.removeItem(key);
          } else {
            window.localStorage.setItem(key, JSON.stringify(nextValue));
          }
          queueMicrotask(() => {
            window.dispatchEvent(
              new CustomEvent<StorageSyncDetail>(STORAGE_SYNC_EVENT, {
                detail: { key, sourceId: hookId },
              })
            );
          });
        } catch {
          // Ignore storage quota or private-mode errors gracefully
        }
        return nextValue;
      });
    },
    [hookId, key]
  );

  return [storedValue, setValue] as const;
}
