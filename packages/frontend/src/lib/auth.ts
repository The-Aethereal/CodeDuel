import type { ApiErrorBody, AuthSession, SessionUser } from '@codeduel/shared';
import { API_URL } from './env';
import { createStore } from './external-store';
import { readLocal, writeLocal } from './storage';

/**
 * The access token lives in this module only. Reloads recover through the httpOnly refresh cookie,
 * so nothing a script injection could read from storage is worth stealing.
 */
export type Session =
  | { status: 'loading'; user: null }
  | { status: 'anonymous'; user: null }
  | { status: 'authenticated'; user: SessionUser };

export const sessionStore = createStore<Session>({ status: 'loading', user: null });
/** Bumped on every new token so the realtime connection can pick it up. */
export const tokenStore = createStore<string | null>(null);

// Only a hint that a refresh cookie probably exists: it spares first-time visitors a failing request.
const HINT = 'cd-signed-in';
let expiresAt = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
let inflight: Promise<boolean> | null = null;
let channel: BroadcastChannel | null = null;

export function setSession(session: AuthSession, announce = false): void {
  expiresAt = Date.now() + session.expires_in * 1000;
  tokenStore.set(session.access_token);
  sessionStore.set({ status: 'authenticated', user: session.user });
  writeLocal(HINT, '1');
  schedule();
  if (announce) channel?.postMessage('signed-in');
}

export function clearSession(announce = false): void {
  clearTimeout(timer);
  expiresAt = 0;
  tokenStore.set(null);
  sessionStore.set({ status: 'anonymous', user: null });
  writeLocal(HINT, null);
  if (announce) channel?.postMessage('signed-out');
}

export function patchUser(patch: Partial<SessionUser>): void {
  sessionStore.set((s) => (s.status === 'authenticated' ? { ...s, user: { ...s.user, ...patch } } : s));
}

function schedule() {
  clearTimeout(timer);
  // A minute early, or halfway for very short tokens. Capped because setTimeout overflows past 24 days.
  const left = expiresAt - Date.now();
  timer = setTimeout(() => void refreshSession(), Math.min(Math.max(left - 60_000, left / 2, 1_000), 2 ** 31 - 1));
}

async function requestRefresh(): Promise<boolean> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/auth/refresh`, { method: 'POST', credentials: 'include' });
  } catch {
    // The API is unreachable, which says nothing about the session. Keep it and try again shortly.
    if (sessionStore.get().status === 'loading') sessionStore.set({ status: 'anonymous', user: null });
    clearTimeout(timer);
    timer = setTimeout(() => void refreshSession(), 8_000);
    return false;
  }
  if (res.ok) {
    setSession((await res.json()) as AuthSession);
    return true;
  }
  if (res.status === 401 || res.status === 403) clearSession();
  else {
    if (sessionStore.get().status === 'loading') sessionStore.set({ status: 'anonymous', user: null });
    clearTimeout(timer);
    timer = setTimeout(() => void refreshSession(), 15_000);
  }
  return false;
}

/**
 * Refresh tokens rotate, so two tabs refreshing at once would look like token theft to the API.
 * One request at a time per tab, and one tab at a time per browser.
 */
export function refreshSession(): Promise<boolean> {
  inflight ??= (
    typeof navigator !== 'undefined' && navigator.locks
      ? navigator.locks.request('cd-refresh', requestRefresh).then((ok) => ok)
      : requestRefresh()
  ).finally(() => {
    inflight = null;
  });
  return inflight;
}

let booted: Promise<void> | null = null;
/** Resolves once we know whether the visitor is signed in. Every API call waits for it. */
export function bootSession(): Promise<void> {
  booted ??= (async () => {
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel('cd-session');
      channel.onmessage = (e) => {
        if (e.data === 'signed-out') clearSession();
        else void refreshSession();
      };
    }
    // Laptops sleep through timers; check as soon as the tab is looked at again.
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && expiresAt && expiresAt - Date.now() < 60_000) void refreshSession();
    });
    if (readLocal(HINT)) await refreshSession();
    else sessionStore.set({ status: 'anonymous', user: null });
  })();
  return booted;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ApiErrorBody['error']['code'] | 'NETWORK',
    message: string,
    readonly details: { path: string; message: string }[] = [],
    readonly retryAfter: number | null = null,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}
