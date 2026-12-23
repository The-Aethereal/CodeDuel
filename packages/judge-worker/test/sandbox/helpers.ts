import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { effectiveLimits, type LanguageId } from '@codeduel/shared';
import { pino } from 'pino';
import { afterAll, beforeAll } from 'vitest';
import { ArtifactCache } from '../../src/judge/cache';
import { Judge, type Execution, type Program } from '../../src/judge/judge';
import { SandboxHost } from '../../src/sandbox/host';

const PROBLEM = { time_limit_ms: 2000, memory_limit_mb: 128 };

/** One host and an empty artifact cache per test file, cleaned up afterwards. */
export function setup() {
  const workerId = `test-${randomUUID()}`;
  const host = new SandboxHost({
    workerId,
    deployment: 'sandbox-tests',
    log: pino({ level: 'silent' }),
    runtime: process.env.JUDGE_RUNTIME,
  });
  let judge!: Judge;
  let dir: string;
  beforeAll(async () => {
    await host.verify();
    dir = await mkdtemp(join(tmpdir(), 'judge-test-'));
    judge = new Judge(host, new ArtifactCache(dir, 256 * 1024 * 1024));
  });
  afterAll(async () => {
    await host.closeAll();
    if (dir) await rm(dir, { recursive: true, force: true });
  });

  const prepare = (language: LanguageId, source: string, problem = PROBLEM): Promise<Program> =>
    judge.prepare({ language, source }, effectiveLimits(language, problem));

  /** Compiles, runs once per input and closes. */
  async function runAll(language: LanguageId, source: string, inputs = [''], problem = PROBLEM): Promise<Execution[]> {
    const program = await prepare(language, source, problem);
    try {
      const out: Execution[] = [];
      for (const input of inputs) out.push(await program.run(input));
      return out;
    } finally {
      await program.close();
    }
  }
  const run = async (language: LanguageId, source: string, input = '', problem = PROBLEM) =>
    (await runAll(language, source, [input], problem))[0]!;

  return { host, workerId, prepare, run, runAll, judge: () => judge };
}

export const stdout = (e: Execution) => e.result.stdout.toString();
export const stderr = (e: Execution) => e.result.stderr.toString();
