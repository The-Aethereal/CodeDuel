import type { CreateRunPayload } from './runs';

export const QUEUES = { submissions: 'submission-queue', runs: 'run-queue', duelClock: 'duel-clock' } as const;

/** Traceparent carried across the queue so one trace spans API and judge. */
export interface TraceCarrier { trace?: Record<string, string> }
/** jobId is the submission id, so enqueueing twice is harmless. */
export interface SubmissionJob extends TraceCarrier { submissionId: string }
export interface RunJob extends TraceCarrier { runId: string; userId: string; payload: CreateRunPayload }
export interface DuelClockJob { roomId: string; kind: 'started' | 'expire' | 'ghost' }

export const redisKeys = {
  run: (id: string) => `run:${id}`,
  worker: (id: string) => `judge:worker:${id}`,
  workerPattern: 'judge:worker:*',
};
export const RUN_TTL_SECONDS = 900;
export const WORKER_TTL_SECONDS = 30;
