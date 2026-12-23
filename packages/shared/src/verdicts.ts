export const SUBMISSION_STATUSES = [
  'pending',
  'queued',
  'running',
  'accepted',
  'wrong_answer',
  'time_limit_exceeded',
  'memory_limit_exceeded',
  'runtime_error',
  'compile_error',
  'system_error',
] as const;
export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];

export type Verdict = Exclude<SubmissionStatus, 'pending' | 'queued' | 'running'>;

export const IN_FLIGHT_STATUSES = ['pending', 'queued', 'running'] as const satisfies readonly SubmissionStatus[];

export const VERDICT_META: Record<SubmissionStatus, { short: string; label: string }> = {
  pending: { short: 'PD', label: 'Pending' },
  queued: { short: 'QU', label: 'In queue' },
  running: { short: 'RN', label: 'Running' },
  accepted: { short: 'AC', label: 'Accepted' },
  wrong_answer: { short: 'WA', label: 'Wrong answer' },
  time_limit_exceeded: { short: 'TLE', label: 'Time limit exceeded' },
  memory_limit_exceeded: { short: 'MLE', label: 'Memory limit exceeded' },
  runtime_error: { short: 'RE', label: 'Runtime error' },
  compile_error: { short: 'CE', label: 'Compile error' },
  system_error: { short: 'SE', label: 'Judge error' },
};

export function isFinal(status: SubmissionStatus): status is Verdict {
  return !(IN_FLIGHT_STATUSES as readonly string[]).includes(status);
}
