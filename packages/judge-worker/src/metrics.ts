import { prom, registry } from '@codeduel/server-kit';

const registers = [registry];

export const judgeDuration = new prom.Histogram({
  name: 'codeduel_judge_duration_seconds',
  help: 'Time from picking a submission up to its verdict.',
  labelNames: ['language'],
  buckets: [0.25, 0.5, 1, 2, 4, 8, 15, 30, 60, 120, 300],
  registers,
});
export const queueWait = new prom.Histogram({
  name: 'codeduel_judge_queue_wait_seconds',
  help: 'Time a job spent waiting before a worker took it.',
  labelNames: ['queue'],
  buckets: [0.01, 0.05, 0.1, 0.5, 1, 2, 5, 10, 30, 60, 300],
  registers,
});
export const compileDuration = new prom.Histogram({
  name: 'codeduel_judge_compile_duration_seconds',
  help: 'Time to compile a program, including the start of its container.',
  labelNames: ['language'],
  buckets: [0.1, 0.25, 0.5, 1, 2, 4, 8, 15, 30],
  registers,
});
export const verdicts = new prom.Counter({
  name: 'codeduel_judge_verdicts_total',
  help: 'Final submission verdicts.',
  labelNames: ['language', 'status'],
  registers,
});
export const cacheLookups = new prom.Counter({
  name: 'codeduel_judge_artifact_cache_lookups_total',
  help: 'Compiled-artifact cache lookups.',
  labelNames: ['result'],
  registers,
});
// A ratio needs both series to exist before the first hit.
for (const result of ['hit', 'miss']) cacheLookups.inc({ result }, 0);
export const activeSandboxes = new prom.Gauge({
  name: 'codeduel_judge_active_sandboxes',
  help: 'Sandbox containers currently held by this worker.',
  registers,
});
