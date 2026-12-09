import { useSyncExternalStore } from 'react';

export type Theme = 'dark' | 'light';

const KEY = 'clarity_theme';
const listeners = new Set<() => void>();

function current(): Theme {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

/** Applies a theme, remembers the choice, and notifies every toggle. */
export function setTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#f3f4f4' : '#121313');
  localStorage.setItem(KEY, theme);
  listeners.forEach((fn) => fn());
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Current theme; index.html sets it before first paint (saved choice, else system). */
export function useTheme(): [Theme, () => void] {
  const theme = useSyncExternalStore(subscribe, current);
  return [theme, () => setTheme(theme === 'dark' ? 'light' : 'dark')];
}
