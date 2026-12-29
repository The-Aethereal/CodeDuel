import { z } from 'zod';
import { roomCodeSchema, slugSchema } from './schemas';

/** What someone can say about the other player of a finished duel. */
export const DUEL_REASONS = {
  outside_help: 'The code does not look like their own work',
  several_accounts: 'One person with several accounts',
  idle: 'They joined and did nothing',
  name: 'An offensive or misleading name',
  other: 'Something else',
} as const;
/** What can be wrong with a problem. */
export const PROBLEM_REASONS = {
  unclear: 'I cannot tell what is asked',
  wrong_statement: 'The statement or a sample is wrong',
  wrong_verdict: 'My solution should have been accepted',
  other: 'Something else',
} as const;
export const REPORT_OUTCOMES = { acted: 'We acted on it', nothing: 'We found nothing to act on' } as const;

export type DuelReason = keyof typeof DUEL_REASONS;
export type ProblemReason = keyof typeof PROBLEM_REASONS;
export type ReportOutcome = keyof typeof REPORT_OUTCOMES;
const keysOf = <T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];

const note = z.string().trim().max(1000).optional().transform((s) => s || undefined);
const explained = (r: { reason: string; note?: string | undefined }) => r.reason !== 'other' || !!r.note;
const explain = { path: ['note'], message: 'Say in a few words what it is' };
export const createReportSchema = z.union([
  z.object({ duel: roomCodeSchema, about: z.string().min(1).max(50), reason: z.enum(keysOf(DUEL_REASONS)), note }).refine(explained, explain),
  z.object({ problem: slugSchema, reason: z.enum(keysOf(PROBLEM_REASONS)), note }).refine(explained, explain),
]);
export type CreateReportInput = z.input<typeof createReportSchema>;
export const answerReportSchema = z.object({ outcome: z.enum(keysOf(REPORT_OUTCOMES)), answer: note });
export type AnswerReportInput = z.input<typeof answerReportSchema>;
export const reportQuery = z.object({
  state: z.enum(['open', 'answered']).default('open'), page: z.coerce.number().int().min(1).max(10_000).default(1), limit: z.coerce.number().int().min(1).max(100).default(20),
});

/** A report as the person who sent it sees it. */
export interface Report {
  id: string; created_at: string; note: string | null;
  /** One of the two is set. */
  duel: { code: string; about: string } | null;
  problem: { id: string; slug: string; title: string } | null;
  reason: string;
  /** Null until somebody has looked at it. */
  answered: { at: string; outcome: ReportOutcome; answer: string | null } | null;
}
export interface AdminReport extends Report { reporter: string }
/** Reports about the administrator who is asking are counted and not shown: they name their sender. */
export interface AdminReports { items: AdminReport[]; total: number; page: number; limit: number; about_you: number }
export const reasonText = (r: Pick<Report, 'reason' | 'duel'>): string => ((r.duel ? DUEL_REASONS : PROBLEM_REASONS) as Record<string, string>)[r.reason] ?? r.reason;
