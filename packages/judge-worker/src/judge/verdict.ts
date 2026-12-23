import { constants } from 'node:os';
import type { RunLimits } from '../languages/runners';
import type { ExecResult } from '../sandbox/sandbox';

export type ProgramFailure = 'time_limit_exceeded' | 'memory_limit_exceeded' | 'runtime_error';

type Observed = Omit<ExecResult, 'stdout' | 'wallMs'>;

/** `null` when the program ran to completion within its limits. */
export function classify(r: Observed, limits: RunLimits, outOfMemory?: RegExp): ProgramFailure | null {
  // Memory first: a program that thrashes near its limit often runs out of time as well.
  if (r.outOfMemory || r.maxRssKb > limits.memoryMb * 1024) return 'memory_limit_exceeded';
  if (r.cpuLimitHit || r.wallLimitHit || r.cpuMs > limits.timeMs) return 'time_limit_exceeded';
  if (r.outputLimitHit) return 'runtime_error';
  if (r.exitCode === 0) return null;
  // Matched on stderr only after a failed exit, so printing the phrase does not change a verdict.
  return outOfMemory?.test(r.stderr.toString('latin1')) ? 'memory_limit_exceeded' : 'runtime_error';
}

const SIGNALS = new Map(Object.entries(constants.signals).map(([name, n]) => [n, name]));
/** Linux numbers that differ from, or are missing on, the platform the worker may be developed on. */
const LINUX_SIGNALS: Record<number, string> = {
  4: 'SIGILL', 6: 'SIGABRT', 7: 'SIGBUS', 8: 'SIGFPE', 9: 'SIGKILL', 11: 'SIGSEGV', 13: 'SIGPIPE', 24: 'SIGXCPU',
  25: 'SIGXFSZ', 31: 'SIGSYS',
};

/** One line on why a program failed, for people looking at their own run. */
export function describeExit(r: Observed): string {
  if (r.spawnErrno) return 'The program could not be started';
  if (r.wallLimitHit) return 'Stopped after waiting too long without using the CPU';
  if (r.outputLimitHit) return 'Output limit exceeded';
  if (r.signal) return `Killed by ${LINUX_SIGNALS[r.signal] ?? SIGNALS.get(r.signal) ?? `signal ${r.signal}`}`;
  return `Exit code ${r.exitCode}`;
}
