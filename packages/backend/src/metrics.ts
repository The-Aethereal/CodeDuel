import { initMetrics, prom, registry } from '@codeduel/server-kit';
import { QUEUES, type QueueCounts, type QueueMode } from '@codeduel/shared';

initMetrics('api');
const registers = [registry];

/** What the gauges read at scrape time. */
interface Source {
  sockets: () => number;
  waiting: () => Promise<Record<QueueMode, number>>;
  queue: (name: string) => Promise<QueueCounts>;
}
let source: Source | null = null;
export const bindGauges = (s: Source) => {
  source = s;
};

export const httpDuration = new prom.Histogram({
  name: 'codeduel_http_request_duration_seconds',
  help: 'Request duration by route template',
  labelNames: ['method', 'route', 'status'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers,
});
export const duelsStarted = new prom.Counter({
  name: 'codeduel_duels_started_total', help: 'Duels started', registers,
});
export const duelsFinished = new prom.Counter({
  name: 'codeduel_duels_finished_total', help: 'Duels decided by this process, by reason', labelNames: ['reason'], registers,
});
export const matchWait = new prom.Histogram({
  name: 'codeduel_matchmaking_wait_seconds',
  help: 'Time from joining the queue to being matched',
  labelNames: ['mode'],
  buckets: [1, 2, 5, 10, 20, 30, 60, 120, 300],
  registers,
});

new prom.Gauge({
  name: 'codeduel_sockets_connected', help: 'Open sockets on this replica', registers,
  collect() {
    this.set(source?.sockets() ?? 0);
  },
});
new prom.Gauge({
  name: 'codeduel_matchmaking_players', help: 'Players waiting for a match', labelNames: ['mode'], registers,
  async collect() {
    const counts = await source?.waiting().catch(() => null);
    if (!counts) return this.reset(); // absent is honest; a stale number is not
    for (const [mode, n] of Object.entries(counts)) this.set({ mode }, n);
  },
});
new prom.Gauge({
  name: 'codeduel_queue_jobs', help: 'Jobs by queue and state', labelNames: ['queue', 'state'], registers,
  async collect() {
    this.reset();
    if (!source) return;
    for (const name of Object.values(QUEUES)) {
      const counts = await source.queue(name).catch(() => null);
      if (!counts) continue;
      for (const state of ['waiting', 'active', 'delayed', 'failed'] as const) this.set({ queue: name, state }, counts[state]);
    }
  },
});
