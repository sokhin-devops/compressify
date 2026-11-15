import { WritableSignal, effect, signal } from '@angular/core';
import { readStorage, writeStorage } from '../../core/utils/storage.utils';

/**
 * Whether a stored value may replace a default. Booleans, arrays and objects
 * must keep their type. String, number and null defaults belong to fields that
 * hold a union (e.g. `1080 | 'original'`) or an optional value, so any finite
 * number, string or null is accepted there.
 */
function compatible(value: unknown, fallback: unknown): boolean {
  if (value === undefined) return false;
  if (typeof fallback === 'boolean') return typeof value === 'boolean';
  if (Array.isArray(fallback)) return Array.isArray(value);
  if (fallback !== null && typeof fallback === 'object') {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }
  return (
    value === null ||
    typeof value === 'string' ||
    (typeof value === 'number' && Number.isFinite(value))
  );
}

/**
 * A signal holding an options object that is restored from and saved to
 * localStorage. Only known keys with compatible values are restored, so old or
 * tampered data cannot break the app. Must be called in an injection context
 * (service or component field).
 */
export function persistedSignal<T extends object>(key: string, defaults: T): WritableSignal<T> {
  const stored: Record<string, unknown> = readStorage<Record<string, unknown>>(key);
  const restored: Record<string, unknown> = { ...(defaults as Record<string, unknown>) };
  for (const [name, fallback] of Object.entries(defaults)) {
    if (compatible(stored[name], fallback)) {
      restored[name] = stored[name];
    }
  }
  const state = signal(restored as T);
  effect(() => writeStorage(key, state()));
  return state;
}
