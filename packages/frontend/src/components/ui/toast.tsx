'use client';

import { Check, Medal, WarningCircle, X, Info } from '@phosphor-icons/react';
import { useSyncExternalStore } from 'react';
import { createStore } from '@/lib/external-store';
import { describeError } from '@/lib/api';
import { IconButton } from './button';

type Kind = 'info' | 'success' | 'error' | 'achievement';
interface Toast {
  id: number;
  kind: Kind;
  title: string;
  body?: string;
}
const EMPTY: Toast[] = [];
const toasts = createStore<Toast[]>(EMPTY);
let nextId = 1;

const dismiss = (id: number) => toasts.set((list) => list.filter((t) => t.id !== id));
function push(kind: Kind, title: string, body?: string) {
  const id = nextId++;
  toasts.set((list) => [...list.slice(-3), { id, kind, title, ...(body ? { body } : {}) }]);
  setTimeout(() => dismiss(id), kind === 'error' ? 8_000 : kind === 'achievement' ? 7_000 : 4_000);
}
export const toast = {
  info: (title: string, body?: string) => push('info', title, body),
  success: (title: string, body?: string) => push('success', title, body),
  achievement: (title: string, body?: string) => push('achievement', title, body),
  error: (title: string, cause?: unknown) => push('error', title, cause === undefined ? undefined : describeError(cause)),
};

const ICONS = { info: Info, success: Check, error: WarningCircle, achievement: Medal };

export function ToastViewport() {
  const list = useSyncExternalStore(toasts.subscribe, toasts.get, () => EMPTY);
  return (
    <div aria-live="polite" className="toasts">
      {list.map((t) => {
        const Icon = ICONS[t.kind];
        return (
          <div
            key={t.id}
            role={t.kind === 'error' ? 'alert' : undefined}
            data-kind={t.kind}
            className="toast"
          >
            <Icon size={18} aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{t.title}</p>
              {t.body && <p className="text-sm text-muted">{t.body}</p>}
            </div>
            <IconButton size="sm" label="Dismiss" onClick={() => dismiss(t.id)}>
              <X size={14} weight="bold" aria-hidden />
            </IconButton>
          </div>
        );
      })}
    </div>
  );
}
