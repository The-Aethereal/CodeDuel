import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { prisma } from '@codeduel/database';
import { ensureSeason, type Logger } from '@codeduel/server-kit';
import { createApp } from './app';
import type { Config } from './config';
import { createContext, type Ctx } from './context';
import { startDuelClock } from './jobs/duelClock';
import { startMatchmaker, waitingCounts } from './jobs/matchmaker';
import { queueCounts, type QueueName } from './jobs/queues';
import { startSweeper } from './jobs/sweeper';
import { bindGauges } from './metrics';
import { attachRealtime } from './realtime/handlers';

export interface RunningServer {
  ctx: Ctx;
  http: Server;
  port: number;
  /** Teardown in the order it has to happen; each step may take a moment. */
  steps: [name: string, run: () => unknown][];
}

export async function startServer(config: Config, log: Logger): Promise<RunningServer> {
  const ctx = createContext(config, log);
  await ensureSeason();
  const http = createServer(createApp(ctx));
  // Longer than the usual 60 s of a load balancer, so it never reuses a connection we just closed.
  http.keepAliveTimeout = 65_000;
  attachRealtime(ctx);
  ctx.io.attach(http);
  bindGauges({
    sockets: () => ctx.io.engine.clientsCount,
    waiting: () => waitingCounts(ctx),
    queue: (name) => queueCounts(ctx, name as QueueName),
  });
  const clock = startDuelClock(ctx);
  const matchmaker = startMatchmaker(ctx);
  const sweeper = startSweeper(ctx);
  await new Promise<void>((resolve, reject) => {
    http.once('error', reject);
    http.listen(config.PORT, resolve);
  });
  return {
    ctx,
    http,
    port: (http.address() as AddressInfo).port,
    steps: [
      ['readiness', () => { ctx.closing = true; }],
      ['timers', () => Promise.all([matchmaker.stop(), sweeper.stop()])],
      // Closes the HTTP server too: no new connections, sockets told to reconnect elsewhere.
      ['http and sockets', async () => {
        const closed = ctx.io.close();
        http.closeIdleConnections();
        await closed;
      }],
      ['duel clock', () => clock.close()],
      ['queues and redis', () => ctx.close()],
      ['database', () => prisma.$disconnect()],
    ],
  };
}
