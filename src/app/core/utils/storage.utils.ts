/** Web Storage helpers that never throw (private mode, blocked storage, SSR). */

export type StorageArea = 'local' | 'session';

function area(name: StorageArea): Storage | undefined {
  return name === 'local' ? globalThis.localStorage : globalThis.sessionStorage;
}

/** A plain string from local or session storage; null when missing or blocked. */
export function readText(name: StorageArea, key: string): string | null {
  try {
    return area(name)?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

/** Stores a plain string, or removes the key when `value` is null. */
export function writeText(name: StorageArea, key: string, value: string | null): void {
  try {
    if (value === null) area(name)?.removeItem(key);
    else area(name)?.setItem(key, value);
  } catch {
    // Storage is a convenience; ignore quota or access errors.
  }
}

/** Keys in local or session storage that start with `prefix`. */
export function storageKeys(name: StorageArea, prefix: string): string[] {
  try {
    const storage = area(name);
    const keys: string[] = [];
    for (let i = 0; i < (storage?.length ?? 0); i++) {
      const key = storage?.key(i);
      if (key?.startsWith(prefix)) keys.push(key);
    }
    return keys;
  } catch {
    return [];
  }
}

export function readStorage<T extends object>(key: string): Partial<T> {
  try {
    const raw = globalThis.localStorage?.getItem(key);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' ? (parsed as Partial<T>) : {};
  } catch {
    return {};
  }
}

export function writeStorage(key: string, value: object): void {
  try {
    globalThis.localStorage?.setItem(key, JSON.stringify(value));
  } catch {
    // Storage is a convenience; ignore quota or access errors.
  }
}
