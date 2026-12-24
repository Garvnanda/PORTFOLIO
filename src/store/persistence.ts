import type { StateStorage } from 'zustand/middleware';

/**
 * localStorage that cannot take the site down. Blocked cookies make even
 * *reading* `window.localStorage` throw, and a full quota makes writing throw —
 * in both cases the setting simply lasts as long as the tab does.
 */
export const safeStorage: StateStorage = {
  getItem: (key) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem: (key, value) => {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* not persisted; the in-memory store still has it */
    }
  },
  removeItem: (key) => {
    try {
      localStorage.removeItem(key);
    } catch {
      /* nothing to remove */
    }
  },
};

export const oneOf = <T extends string>(value: unknown, options: readonly T[], fallback: T): T =>
  options.includes(value as T) ? (value as T) : fallback;
