import {
  isFinal,
  type ClientToServerEvents,
  type RunResult,
  type ServerToClientEvents,
  type SubmissionStatus,
  type SubmissionUpdate,
  type Verdict,
} from '@codeduel/shared';
import { io, type Socket } from 'socket.io-client';
import { bootSession, refreshSession, sessionStore, tokenStore } from './auth';
import { applySamples, type ClockSample } from './clock';
import { apiOrigin } from './env';
import { createStore } from './external-store';

export type AppSocket = Socket<ServerToClientEvents, ClientToServerEvents>;
export type ConnectionState = 'idle' | 'connecting' | 'online' | 'offline';

export const connectionStore = createStore<ConnectionState>('idle');

// ── Live results ────────────────────────────────────────────────────────────────────────────────
export interface LiveSubmission {
  status: SubmissionStatus;
  passed: number;
  total: number;
  tests: Record<number, { verdict: Verdict; exec_time_ms: number }>;
}
/**
 * Events are collected whether or not anyone is listening yet: a fast judge can finish before the
 * POST that created the submission has even returned its id.
 */
export const submissionStore = createStore<ReadonlyMap<string, LiveSubmission>>(new Map());
export const runStore = createStore<ReadonlyMap<string, RunResult>>(new Map());
const KEEP = 24;

function put<V>(map: ReadonlyMap<string, V>, id: string, value: V): Map<string, V> {
  const next = new Map(map);
  next.set(id, value);
  if (next.size > KEEP) next.delete(next.keys().next().value!);
  return next;
}
const EMPTY: LiveSubmission = { status: 'queued', passed: 0, total: 0, tests: {} };

function onSubmission(e: SubmissionUpdate) {
  submissionStore.set((map) => {
    const prev = map.get(e.submission_id) ?? EMPTY;
    // A late progress event must not reopen a finished submission.
    if (isFinal(prev.status) && !isFinal(e.status)) return map;
    return put(map, e.submission_id, {
      ...prev,
      status: e.status,
      passed: e.passed_tests,
      total: Math.max(prev.total, e.total_tests),
    });
  });
}
const onTest: ServerToClientEvents['submission:test'] = (e) =>
  submissionStore.set((map) => {
    const prev = map.get(e.submission_id) ?? { ...EMPTY, status: 'running' as const };
    const tests = { ...prev.tests, [e.index]: { verdict: e.verdict, exec_time_ms: e.exec_time_ms } };
    return put(map, e.submission_id, {
      ...prev,
      tests,
      total: Math.max(prev.total, e.total),
      passed: Math.max(prev.passed, Object.values(tests).filter((t) => t.verdict === 'accepted').length),
    });
  });

// ── Connection ──────────────────────────────────────────────────────────────────────────────────
let socket: AppSocket | null = null;
let authRetries = 0;

async function syncClock(s: AppSocket) {
  const samples: ClockSample[] = [];
  for (let i = 0; i < 7 && s.connected; i++) {
    const sentAt = Date.now();
    try {
      const serverNow = (await s.timeout(3000).emitWithAck('clock:sync')) as number;
      samples.push({ sentAt, receivedAt: Date.now(), serverNow });
    } catch {
      break;
    }
    await new Promise((r) => setTimeout(r, 120));
  }
  applySamples(samples);
}

export function getSocket(): AppSocket {
  if (socket) return socket;
  const s: AppSocket = io(apiOrigin(), {
    autoConnect: false,
    withCredentials: true,
    transports: ['websocket', 'polling'],
    reconnectionDelay: 400,
    reconnectionDelayMax: 5_000,
    // Evaluated on every attempt, so a reconnect always presents the current token.
    auth: (cb) => cb(tokenStore.get() ? { token: tokenStore.get() } : {}),
  });
  s.on('connect', () => {
    authRetries = 0;
    connectionStore.set('online');
    void syncClock(s);
  });
  s.on('disconnect', (reason) => {
    connectionStore.set(reason === 'io client disconnect' ? 'idle' : 'offline');
    // The server closes sockets whose token ran out; Socket.IO does not retry those by itself.
    if (reason === 'io server disconnect') void refreshSession().finally(() => s.connect());
  });
  s.on('connect_error', () => {
    connectionStore.set('offline');
    // `active` is false when the server rejected the handshake rather than being unreachable.
    if (!s.active && authRetries++ < 3) {
      const retry = () => setTimeout(() => s.connect(), 800 * authRetries);
      if (tokenStore.get()) void refreshSession().finally(retry);
      else retry();
    }
  });
  // A socket takes up to 45 seconds to notice that the network is gone. The browser knows at once.
  window.addEventListener('offline', () => s.active && connectionStore.set('offline'));
  window.addEventListener('online', () => {
    if (s.connected) s.io.engine.close(); // may be dead without knowing; connecting again also fetches the state
  });
  s.on('submission:update', onSubmission);
  s.on('submission:test', onTest);
  s.on('run:update', (run) => runStore.set((map) => put(map, run.id, run)));
  socket = s;
  return s;
}

/** Signed-out visitors connect only on pages that need it, such as watching a duel. */
export async function ensureConnected(): Promise<AppSocket> {
  await bootSession();
  const s = getSocket();
  if (!s.connected && !s.active) {
    connectionStore.set('connecting');
    s.connect();
  }
  return s;
}

/** Follows the session: who you are decides which rooms the server puts this socket in. */
export function followSession(): () => void {
  let userId: string | null = null;
  const apply = () => {
    const next = sessionStore.get();
    if (next.status === 'loading') return;
    const id = next.user?.id ?? null;
    if (id === userId) return;
    userId = id;
    const wasUsed = socket?.active ?? false;
    if (wasUsed) socket!.disconnect();
    if (id || wasUsed) void ensureConnected();
  };
  apply();
  const stop = sessionStore.subscribe(apply);
  return () => {
    stop();
    socket?.disconnect();
  };
}
