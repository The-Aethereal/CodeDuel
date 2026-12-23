'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { LANGUAGE_IDS, type LanguageId } from '@codeduel/shared';
import { readLocal, writeLocal } from './storage';
import { createStore } from './external-store';
import { THEME_KEY } from './theme-script';

export type ThemeChoice = 'dark' | 'light' | 'system';
export interface Preferences {
  language: LanguageId;
  fontSize: number;
  tabSize: number;
  wordWrap: boolean;
  lineNumbers: 'on' | 'relative' | 'off';
  sound: boolean;
}
const DEFAULTS: Preferences = {
  language: 'cpp',
  fontSize: 14,
  tabSize: 4,
  wordWrap: false,
  lineNumbers: 'on',
  sound: false,
};
const KEY = 'cd-preferences';

function load(): Preferences {
  try {
    const raw = JSON.parse(readLocal(KEY) ?? '{}') as Partial<Preferences>;
    const merged = { ...DEFAULTS, ...raw };
    if (!LANGUAGE_IDS.includes(merged.language)) merged.language = DEFAULTS.language;
    return merged;
  } catch {
    return DEFAULTS;
  }
}
const prefs = createStore<Preferences>(typeof window === 'undefined' ? DEFAULTS : load());
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) prefs.set(load());
  });
}

export const getPreferences = prefs.get;
export function setPreferences(patch: Partial<Preferences>): void {
  prefs.set((p) => ({ ...p, ...patch }));
  writeLocal(KEY, JSON.stringify(prefs.get()));
}
export const usePreferences = () => useSyncExternalStore(prefs.subscribe, prefs.get, () => DEFAULTS);

// ── Theme ───────────────────────────────────────────────────────────────────────────────────────

const readChoice = (): ThemeChoice => {
  const v = readLocal(THEME_KEY);
  return v === 'light' || v === 'system' ? v : 'dark';
};
const choice = createStore<ThemeChoice>(readChoice());
const resolve = (c: ThemeChoice): 'dark' | 'light' =>
  c === 'system' ? (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : c;

function applyTheme() {
  document.documentElement.dataset.theme = resolve(choice.get());
}
export function setTheme(next: ThemeChoice): void {
  writeLocal(THEME_KEY, next);
  choice.set(next);
  applyTheme();
}
export const toggleTheme = () => setTheme(resolve(choice.get()) === 'dark' ? 'light' : 'dark');

export function useTheme(): { choice: ThemeChoice; resolved: 'dark' | 'light' } {
  const subscribe = useCallback((cb: () => void) => {
    const media = window.matchMedia('(prefers-color-scheme: light)');
    const onMedia = () => {
      applyTheme();
      cb();
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key !== THEME_KEY) return;
      choice.set(readChoice());
      applyTheme();
    };
    media.addEventListener('change', onMedia);
    window.addEventListener('storage', onStorage);
    const stop = choice.subscribe(cb);
    return () => {
      stop();
      media.removeEventListener('change', onMedia);
      window.removeEventListener('storage', onStorage);
    };
  }, []);
  const c = useSyncExternalStore(subscribe, choice.get, () => 'dark' as const);
  const resolved = useSyncExternalStore(
    subscribe,
    () => resolve(choice.get()),
    () => 'dark' as const,
  );
  return { choice: c, resolved };
}
