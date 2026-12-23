import type { CreateRunInput, RunResult } from '@codeduel/shared';
import { createRun, getRun } from './queries';
import { runStore } from './realtime';

/** Starts a run and resolves with its final state. For scripted work such as generating outputs. */
export async function runToEnd(input: CreateRunInput, onProgress?: (r: RunResult) => void, timeoutMs = 180_000): Promise<RunResult> {
  const { run_id } = await createRun(input);
  const stop = runStore.subscribe(() => {
    const r = runStore.get().get(run_id);
    if (r) onProgress?.(r);
  });
  try {
    for (const end = Date.now() + timeoutMs; Date.now() < end; ) {
      const live = runStore.get().get(run_id);
      const r = live?.status === 'done' || live?.status === 'failed' ? live : await getRun(run_id);
      if (r.status === 'done' || r.status === 'failed') return r;
      onProgress?.(r);
      await new Promise((ok) => setTimeout(ok, 900));
    }
  } finally {
    stop();
  }
  throw new Error('The judge did not finish in time. Try fewer or smaller inputs.');
}
