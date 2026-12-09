import { useSyncExternalStore } from 'react';

/** Demo mode: the app runs on bundled sample data with no account and no
 *  backend. Entered from the landing page or by opening /?demo. Lasts for
 *  the browser tab (sessionStorage), so a refresh keeps you in the demo. */

const KEY = 'clarity_demo';
const listeners = new Set<() => void>();

function fromUrl(): boolean {
  const params = new URLSearchParams(window.location.search);
  if (!params.has('demo')) return false;
  sessionStorage.setItem(KEY, '1');
  params.delete('demo');
  const rest = params.toString();
  window.history.replaceState(null, '', window.location.pathname + (rest ? `?${rest}` : '') + window.location.hash);
  return true;
}

let active = fromUrl() || sessionStorage.getItem(KEY) === '1';

export const isDemo = (): boolean => active;

function set(value: boolean): void {
  active = value;
  if (value) sessionStorage.setItem(KEY, '1');
  else sessionStorage.removeItem(KEY);
  listeners.forEach((fn) => fn());
}

export const enterDemo = (): void => set(true);
export const leaveDemo = (): void => set(false);

export function useDemo(): boolean {
  return useSyncExternalStore(
    (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    isDemo,
  );
}
