'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { LANGUAGES, type LanguageId } from '@codeduel/shared';
import { loadDraft, saveDraft } from '@/lib/drafts';

const never = () => () => {};

const SAVE_MS = 400;

/** One buffer per language, written to localStorage while you type, so a crash costs less than a second of it. */
export function useDrafts(scope: string, language: LanguageId) {
  const [buffers, setBuffers] = useState<Partial<Record<LanguageId, string>>>({});
  const code = buffers[language] ?? loadDraft(scope, language);
  // The server cannot see drafts. Claiming "unchanged" there would leave the reset button disabled for good.
  const hydrated = useSyncExternalStore(never, () => true, () => false);
  const dirty = useRef(new Map<LanguageId, string>());

  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const flush = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = undefined;
    for (const [lang, source] of dirty.current) saveDraft(scope, lang, source);
    dirty.current.clear();
  }, [scope]);

  const setCode = useCallback(
    (source: string) => {
      setBuffers((b) => (b[language] === source ? b : { ...b, [language]: source }));
      dirty.current.set(language, source);
    },
    [language],
  );
  useEffect(() => {
    // Not started again by every key: someone who types without a pause would never be saved.
    if (dirty.current.size > 0) timer.current ??= setTimeout(flush, SAVE_MS);
  }, [buffers, flush]);
  useEffect(() => {
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [flush]);

  const restore = useCallback((lang: LanguageId, source: string) => {
    setBuffers((b) => ({ ...b, [lang]: source }));
    dirty.current.set(lang, source);
  }, []);
  return { code, setCode, restore, reset: () => setCode(LANGUAGES[language].template), isTemplate: hydrated && code === LANGUAGES[language].template };
}
