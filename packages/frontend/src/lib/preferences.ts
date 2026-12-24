'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { LANGUAGE_IDS, type LanguageId } from '@codeduel/shared';
import { readLocal, writeLocal } from './storage';
import { createStore } from './external-store';
import { THEME_KEY } from './theme-script';
import { DEFAULT_THEME, parseThemeChoice, resolveTheme, THEMES, type ThemeChoice, type ThemeId } from './themes';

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

const LIGHT = '(prefers-color-scheme: light)';
const readChoice = (): ThemeChoice => parseThemeChoice(readLocal(THEME_KEY));
const choice = createStore<ThemeChoice>(readChoice());
const resolved = (): ThemeId => resolveTheme(choice.get(), window.matchMedia(LIGHT).matches);

function applyTheme() {
  const root = document.documentElement;
  const next = resolved();
  if (root.dataset.theme === next) return;
  root.dataset.swapping = '';
  root.dataset.theme = next;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEMES[next].chrome);
  requestAnimationFrame(() => requestAnimationFrame(() => delete root.dataset.swapping));
}
export function setTheme(next: ThemeChoice): void {
  writeLocal(THEME_KEY, next);
  choice.set(next);
  applyTheme();
}

/** The saved choice, and the theme it stands for right now. */
export function useTheme(): { choice: ThemeChoice; theme: ThemeId } {
  const subscribe = useCallback((cb: () => void) => {
    const media = window.matchMedia(LIGHT);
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
  return {
    choice: useSyncExternalStore(subscribe, choice.get, () => DEFAULT_THEME),
    theme: useSyncExternalStore(subscribe, resolved, () => DEFAULT_THEME),
  };
}
