'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { isFinal, type CreateRunInput, type RunResult, type SubmissionDetail } from '@codeduel/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createRun, createSubmission, getRun, keys, submissionOptions } from './queries';
import { runStore, submissionStore, type LiveSubmission } from './realtime';

const runDone = (r: RunResult | undefined) => r?.status === 'done' || r?.status === 'failed';

/** One run at a time. The socket streams progress; a slow poll covers a dropped connection. */
export function useRun() {
  const start = useMutation({ mutationFn: (input: CreateRunInput) => createRun(input) });
  const id = start.data?.run_id;
  const live = useSyncExternalStore(
    runStore.subscribe,
    () => (id ? runStore.get().get(id) : undefined),
    () => undefined,
  );
  const polled = useQuery({
    queryKey: ['run', id],
    queryFn: () => getRun(id!),
    enabled: !!id && !runDone(live),
    refetchInterval: (q) => (runDone(q.state.data) ? false : 2_000),
  });
  const result = runDone(polled.data) && !runDone(live) ? polled.data : (live ?? polled.data);
  return {
    start: start.mutate,
    reset: start.reset,
    error: start.error ?? (result ? null : polled.error),
    result: start.isPending ? undefined : result,
    isActive: start.isPending || (!!id && !runDone(result) && !polled.isError),
    /** True from the first click on, so panels know whether there is anything to show. */
    isUsed: !start.isIdle,
  };
}

export interface SubmissionProgress extends LiveSubmission {
  id: string;
  ahead: number | null;
  detail: SubmissionDetail | undefined;
}

export function useSubmit() {
  const qc = useQueryClient();
  const start = useMutation({ mutationFn: createSubmission });
  const id = start.data?.submission_id;
  const live = useSyncExternalStore(
    submissionStore.subscribe,
    () => (id ? submissionStore.get().get(id) : undefined),
    () => undefined,
  );
  const liveFinal = live !== undefined && isFinal(live.status);
  const { data: detail, refetch } = useQuery({
    ...submissionOptions(id ?? ''),
    enabled: !!id,
    refetchInterval: (q) => (q.state.data && isFinal(q.state.data.status) ? false : 2_500),
  });
  const finished = liveFinal || (detail !== undefined && isFinal(detail.status));
  useEffect(() => {
    if (!finished) return;
    void refetch();
    void qc.invalidateQueries({ queryKey: [...keys.submissions, 'list'] });
    void qc.invalidateQueries({ queryKey: [...keys.problems, 'list'] });
    void qc.invalidateQueries({ queryKey: [...keys.problems, 'daily'] });
    void qc.invalidateQueries({ queryKey: keys.start });
  }, [finished, refetch, qc]);

  let progress: SubmissionProgress | undefined;
  if (id && !start.isPending) {
    const polled: LiveSubmission | undefined = detail && {
      status: detail.status,
      passed: detail.passed_tests,
      total: detail.total_tests,
      tests: Object.fromEntries(detail.results.map((r) => [r.index, { verdict: r.status, exec_time_ms: r.exec_time_ms ?? 0 }])),
    };
    const base =
      polled && isFinal(polled.status)
        ? polled
        : (live ?? polled ?? { status: 'queued' as const, passed: 0, total: 0, tests: {} });
    progress = { ...base, id, ahead: base.status === 'queued' ? (detail?.ahead ?? null) : null, detail: detail && isFinal(detail.status) ? detail : undefined };
  }
  return {
    start: start.mutate,
    reset: start.reset,
    error: start.error,
    progress,
    isActive: start.isPending || (!!id && !finished),
    isUsed: !start.isIdle,
  };
}
