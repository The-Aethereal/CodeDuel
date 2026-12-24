'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';
import { matchShortcut, SHORTCUTS, type ShortcutId } from './shortcuts';

type Handler = () => void;
interface Entry {
  id: ShortcutId;
  handler: { current: Handler };
}
const entries: Entry[] = [];
let pending: string[] = [];
let pendingTimer: ReturnType<typeof setTimeout> | undefined;

export const isMac = () => /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent);
const noop = () => () => {};
/** False during hydration, then the truth. */
export const useIsMac = () => useSyncExternalStore(noop, isMac, () => false);

const isTyping = (el: Element | null) =>
  el instanceof HTMLElement && (el.isContentEditable || el.matches('input:not([type=checkbox],[type=radio],[type=range]), textarea, select, [role=textbox]'));

function onKeyDown(e: KeyboardEvent) {
  if (e.isComposing || ['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return;
  const target = e.target instanceof Element ? e.target : null;
  const typing = isTyping(target);
  const modal = document.querySelector('dialog[open]') !== null;
  const active = entries
    .map((x) => x.id)
    .filter((id) => {
      const { keys } = SHORTCUTS[id];
      if (modal && id !== 'palette') return false;
      if (typing && !/\b(mod|alt)\+/.test(keys)) return false;
      // Let Space and Enter keep pressing whatever button or link has focus.
      if ((keys === 'enter' || keys === 'space') && target?.closest('a, button, summary, [role=tab], [role=menuitem]')) return false;
      if ((keys === 'left' || keys === 'right') && target?.closest('[role=tab], [role=separator], [role=slider], input')) return false;
      return true;
    });
  const result = matchShortcut(active, pending, e, isMac());
  clearTimeout(pendingTimer);
  pending = result.pending;
  if (result.status === 'none') return;
  // Capture phase plus stopPropagation: Monaco binds some of the same chords.
  e.preventDefault();
  e.stopPropagation();
  if (result.status === 'partial') {
    pendingTimer = setTimeout(() => (pending = []), 1200);
    return;
  }
  // Most recently mounted wins, so a page can override a global binding.
  entries.findLast((x) => x.id === result.id)?.handler.current();
}

export function useShortcut(id: ShortcutId, handler: Handler, enabled = true): void {
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  });
  useEffect(() => {
    if (!enabled) return;
    const entry: Entry = { id, handler: latest };
    if (entries.length === 0) window.addEventListener('keydown', onKeyDown, true);
    entries.push(entry);
    return () => {
      entries.splice(entries.indexOf(entry), 1);
      if (entries.length === 0) window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [id, enabled]);
}
