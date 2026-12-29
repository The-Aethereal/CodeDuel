import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { prisma, type Prisma, type Problem, type User } from '@codeduel/database';
import { createLogger, createRedis, finalizeSubmission, settleDuel } from '@codeduel/server-kit';
import type { ClientToServerEvents, DuelView, ServerToClientEvents, Verdict } from '@codeduel/shared';
import { io, type Socket } from 'socket.io-client';
import request from 'supertest';
import type { Config } from '../../src/config';
import { signToken } from '../../src/lib/tokens';
import { syncDuel } from '../../src/realtime/presence';
import { startServer, type RunningServer } from '../../src/server';

export const ORIGIN = 'http://web.test';
export type Client = Socket<ServerToClientEvents, ClientToServerEvents>;

const running: RunningServer[] = [];
const sockets: Client[] = [];
const log = createLogger('test');

const config = (over: Partial<Config> = {}): Config => ({
  NODE_ENV: 'test', PORT: 0, DATABASE_URL: process.env.DATABASE_URL!, REDIS_URL: process.env.REDIS_URL!, WEB_ORIGIN: [ORIGIN],
  JWT_SECRET: 'integration-tests-only-integration-tests-only', TRUST_PROXY: 1, RATE_LIMIT_SCALE: 1000,
  socketKey: `test-${process.env.VITEST_POOL_ID}`, METRICS_TOKEN: undefined, ...over,
});

export async function start(over: Partial<Config> = {}): Promise<RunningServer> {
  const server = await startServer(config(over), log);
  running.push(server);
  return server;
}

/** Empties this worker's database and Redis index. Call before `start`. */
export async function reset(): Promise<void> {
  const tables = await prisma.$queryRaw<{ t: string }[]>`
    SELECT quote_ident(tablename) AS t FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await prisma.$executeRawUnsafe(`TRUNCATE ${tables.map((r) => r.t).join(', ')} RESTART IDENTITY CASCADE`);
  const redis = createRedis(process.env.REDIS_URL!, log);
  await redis.flushdb();
  await redis.quit();
}

export async function stopAll(): Promise<void> {
  for (const s of sockets.splice(0)) s.disconnect();
  // The servers of one file share the Prisma client, so it goes last, once.
  for (const s of running.splice(0)) for (const [name, step] of s.steps) if (name !== 'database') await step();
  await prisma.$disconnect();
}

export const http = (s: RunningServer) => request(s.http);

export interface Actor { user: User; token: string }
let n = 0;
/** Straight into the database: hashing a password for every test user would dominate the run time. */
export async function actor(s: RunningServer, over: Partial<Prisma.UserUncheckedCreateInput> = {}): Promise<Actor> {
  const username = `u${++n}_${randomUUID().slice(0, 8)}`;
  const user = await prisma.user.create({ data: { username, email: `${username}@example.test`, password_hash: 'unusable', ...over } });
  return { user, token: signToken(s.ctx.config, user) };
}

/** JSON request as `who`. */
export function call(s: RunningServer, who: Actor | null, method: 'get' | 'post' | 'patch' | 'delete', path: string, body?: object) {
  const r = http(s)[method](path);
  if (who) void r.set('Authorization', `Bearer ${who.token}`);
  return body ? r.send(body) : r;
}

export const HIDDEN = 'HIDDEN-TEST-DATA';
export async function problem(over: Partial<Prisma.ProblemUncheckedCreateInput> = {}): Promise<Problem> {
  const slug = over.slug ?? `p-${randomUUID().slice(0, 8)}`;
  return prisma.problem.create({
    data: {
      slug, title: `Problem ${slug}`, description: 'Add two numbers.', difficulty: 'easy', is_published: true, editorial: 'Use plus.',
      reference_source: `${HIDDEN}-reference`, checker_source: `${HIDDEN}-checker`, generator_source: `${HIDDEN}-generator`,
      test_cases: {
        create: [
          { input_data: '1 2', expected_output: '3', is_sample: true, order_index: 0 },
          { input_data: `${HIDDEN}-in`, expected_output: `${HIDDEN}-out`, order_index: 1 },
        ],
      },
      ...over,
    },
  });
}

/** Plays the judge: stores a verdict with per-test rows and settles the duel, as the worker does. */
export async function judge(s: RunningServer, submissionId: string, status: Verdict, passed = status === 'accepted' ? 2 : 1) {
  const sub = await prisma.submission.findUniqueOrThrow({ where: { id: submissionId }, include: { problem: { include: { test_cases: { orderBy: { order_index: 'asc' } } } } } });
  await prisma.submissionTestResult.createMany({
    data: sub.problem.test_cases.map((t, i) => ({
      submission_id: sub.id, test_case_id: t.id, order_index: i, status: i < passed ? 'accepted' : status, exec_time_ms: 5,
      actual_output: t.expected_output, stderr: t.is_sample ? '' : `${HIDDEN}-stderr`,
    })),
  });
  const result = await finalizeSubmission(sub.id, {
    status, passed_tests: passed, total_tests: sub.problem.test_cases.length, exec_time_ms: 5, memory_used_mb: 3, judge_output: null,
  });
  if (sub.room_id) await settleDuel(sub.room_id, s.ctx.duel);
  return result;
}

export async function submit(s: RunningServer, who: Actor, problemId: string, duel_code?: string): Promise<string> {
  const res = await call(s, who, 'post', '/api/submissions', { problem_id: problemId, language: 'cpp', source_code: 'int main(){}', duel_code });
  if (res.status !== 202) throw new Error(`submit failed: ${res.status} ${res.text}`);
  return (res.body as { submission_id: string }).submission_id;
}

export async function lobby(s: RunningServer, host: Actor, guest: Actor, over: object = {}): Promise<string> {
  const created = await call(s, host, 'post', '/api/duels', { difficulty: 'easy', ...over });
  const { code } = created.body as DuelView;
  const joined = await call(s, guest, 'post', '/api/duels/join', { code });
  if (joined.status !== 200) throw new Error(`join failed: ${joined.text}`);
  return code;
}

/** A started duel with its countdown skipped, for tests that are not about the countdown. */
export async function liveDuel(s: RunningServer, host: Actor, guest: Actor, over: object = {}) {
  const code = await lobby(s, host, guest, over);
  const started = await call(s, host, 'post', `/api/duels/${code}/start`);
  if (started.status !== 200) throw new Error(`start failed: ${started.text}`);
  return prisma.duelRoom.update({ where: { code }, data: { started_at: new Date(Date.now() - 1000) } });
}

/** Moves the deadline into the past, as if the whole duration had gone by. */
export const expire = (code: string) =>
  prisma.duelRoom.update({ where: { code }, data: { started_at: new Date(Date.now() - 60_000), ends_at: new Date(Date.now() - 1000) } });

export async function connect(s: RunningServer, who: Actor | null, token = who?.token): Promise<Client> {
  const socket: Client = io(`http://127.0.0.1:${s.port}`, { transports: ['websocket'], auth: token ? { token } : {}, reconnection: false, forceNew: true });
  sockets.push(socket);
  await new Promise<void>((ok, fail) => {
    socket.once('connect', ok);
    socket.once('connect_error', fail);
  });
  return socket;
}

export function joinRoom(socket: Client, code: string) {
  return new Promise<Parameters<Parameters<ClientToServerEvents['duel:join']>[1]>[0]>((resolve) => socket.emit('duel:join', code, resolve));
}

/** Closes a connection and waits until its server has drawn the conclusions, also when there are none to see. */
export async function leave(s: RunningServer, socket: Client, code: string): Promise<void> {
  const id = socket.id!;
  socket.disconnect();
  await until(async () => !s.ctx.io.sockets.sockets.has(id));
  await syncDuel(s.ctx, code); // one at a time per duel, so it returns after the one that the disconnect started
}

/** The server's answer comes after everything it had sent this socket before, so whatever has not arrived was not sent. */
export const caughtUp = (socket: Client) => new Promise<number>((resolve) => socket.emit('clock:sync', resolve));

/** Resolves with the first event that satisfies the predicate. */
export function next<E extends keyof ServerToClientEvents>(
  socket: Client, event: E, where: (e: Parameters<ServerToClientEvents[E]>[0]) => boolean = () => true, ms = 10_000,
): Promise<Parameters<ServerToClientEvents[E]>[0]> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, listener as never);
      reject(new Error(`no matching ${event} within ${ms} ms`));
    }, ms);
    const listener = (e: Parameters<ServerToClientEvents[E]>[0]) => {
      if (!where(e)) return;
      clearTimeout(timer);
      socket.off(event, listener as never);
      resolve(e);
    };
    socket.on(event, listener as never);
  });
}

export async function until<T>(probe: () => Promise<T | null | undefined | false>, ms = 8_000): Promise<T> {
  for (const end = Date.now() + ms; ; await sleep(25)) {
    const v = await probe();
    if (v) return v;
    if (Date.now() > end) throw new Error('condition not met in time');
  }
}
export { prisma };
