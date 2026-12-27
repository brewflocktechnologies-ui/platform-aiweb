import { useSyncExternalStore } from 'react';

export type Mode = 'light' | 'dark';

const KEY = 'aiweb.mode';
const listeners = new Set<() => void>();

const systemMode = (): Mode =>
  window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

/** The saved mode, else the operating system's. */
export function currentMode(): Mode {
  const saved = localStorage.getItem(KEY);
  return saved === 'light' || saved === 'dark' ? saved : systemMode();
}

/**
 * The design system's tokens apply to `[data-ds-system][data-ds-mode]`. They sit on <html>, so the page and the
 * popups the components render into <body> share one theme.
 */
export function applyMode(mode: Mode, system = 'default'): void {
  document.documentElement.dataset.dsSystem = system;
  document.documentElement.dataset.dsMode = mode;
}

export function setMode(mode: Mode): void {
  localStorage.setItem(KEY, mode);
  applyMode(mode);
  listeners.forEach((notify) => notify());
}

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => listeners.delete(notify);
};

export const useMode = (): Mode => useSyncExternalStore(subscribe, currentMode);
