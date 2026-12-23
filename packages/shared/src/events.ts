import type { DuelView, RunResult } from './api';
import type { AchievementId } from './achievements';
import type { LanguageId } from './languages';
import type { IntegrityKind, QueueMode } from './schemas';
import type { SubmissionStatus, Verdict } from './verdicts';

/**
 * Realtime contract. Sockets authenticate in the handshake (`auth: { token }`) and join
 * `user:<id>` automatically, so a client can never miss the first events of its own submission.
 * Signed-out sockets may only watch duels that allow spectators.
 */
export interface SubmissionUpdate {
  submission_id: string; status: SubmissionStatus; passed_tests: number; total_tests: number; score: number;
  exec_time_ms: number | null; memory_used_mb: number | null; judge_output: string | null;
}
export interface TestCaseUpdate {
  submission_id: string; index: number; total: number; verdict: Verdict; exec_time_ms: number;
}
export interface DuelProgress {
  code: string; user_id: string; passed_tests: number; total_tests: number; attempts: number; status: SubmissionStatus;
}

export interface ServerToClientEvents {
  'submission:update': (e: SubmissionUpdate) => void;
  'submission:test': (e: TestCaseUpdate) => void;
  'run:update': (e: RunResult) => void;
  /** Full authoritative state on every transition. Clients replace what they have. */
  'duel:state': (e: DuelView) => void;
  /** High-frequency test-by-test progress between states. */
  'duel:progress': (e: DuelProgress) => void;
  'match:found': (e: { code: string; mode: QueueMode }) => void;
  'match:removed': (e: { reason: 'timeout' | 'left' }) => void;
  'achievement:earned': (e: { id: AchievementId }) => void;
}

export type Ack<T> = (r: { ok: true; data: T } | { ok: false; error: string }) => void;

export interface ClientToServerEvents {
  /** Join as player or spectator. The ack carries the current state, so it doubles as recovery. */
  'duel:join': (code: string, ack: Ack<{ view: DuelView; role: 'player' | 'spectator' }>) => void;
  'duel:leave': (code: string) => void;
  'duel:snapshot': (e: { code: string; language: LanguageId; source: string }) => void;
  'duel:integrity': (e: { code: string; kind: IntegrityKind; amount: number }) => void;
  /** Round-trip time sync: the ack is the server's epoch milliseconds. */
  'clock:sync': (ack: (serverNow: number) => void) => void;
  'match:heartbeat': () => void;
}

export const rooms = {
  user: (id: string) => `user:${id}`,
  duel: (code: string) => `duel:${code.toUpperCase()}`,
};
