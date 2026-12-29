import type { AchievementId } from './achievements';
import type { CheckerType } from './checkers';
import type { LanguageId } from './languages';
import type { Difficulty, IntegrityKind, QueueMode } from './schemas';
import type { SubmissionStatus, Verdict } from './verdicts';

/** Response contracts. All timestamps are ISO-8601 strings. */

export const ERROR_CODES = [
  'VALIDATION', 'UNAUTHENTICATED', 'TOKEN_EXPIRED', 'FORBIDDEN', 'BANNED', 'NOT_FOUND', 'CONFLICT',
  'RATE_LIMITED', 'INTERNAL', 'UNAVAILABLE', 'INVALID_CREDENTIALS', 'ROOM_FULL', 'ROOM_CLOSED',
  'NOT_PARTICIPANT', 'DUEL_NOT_RUNNING', 'ALREADY_IN_DUEL', 'NO_PROBLEMS', 'WRONG_PROBLEM',
  'TOO_MANY_IN_FLIGHT', 'LOCKED',
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];
export interface ApiErrorBody {
  error: { code: ErrorCode; message: string; details?: { path: string; message: string }[]; request_id?: string };
}
export interface Page<T> { items: T[]; total: number; page: number; limit: number }

export type Role = 'admin' | 'participant';
export interface SessionUser {
  id: string; username: string; email: string; role: Role; rating: number; rd: number;
}
export interface AuthSession { access_token: string; expires_in: number; user: SessionUser }
export interface SiteInfo { password_reset: boolean; contact_email: string | null }
export interface PlayerBrief { id: string; username: string; rating: number; rd: number }

export interface Tag { id: string; name: string }
export type SolveState = 'solved' | 'attempted' | 'unsolved';
export interface ProblemListItem {
  id: string; slug: string; title: string; difficulty: Difficulty; tags: Tag[];
  submissions: number; accepted: number; user_status?: SolveState;
}
export interface SampleCase { id: string; input: string; output: string; explanation: string | null }
export interface ProblemDetail extends ProblemListItem {
  description: string; input_format: string | null; output_format: string | null; constraints: string | null;
  time_limit_ms: number; memory_limit_mb: number; checker_type: CheckerType; samples: SampleCase[];
  has_editorial: boolean;
}
/** Everyone of one level gets the same problem on the same date. `date` is the reader's own. */
export interface DailyChallenge { date: string; next_at: string; problem: ProblemListItem; solved_24h: number; solved_by_me: boolean }
export type StartStep = 'account' | 'solve' | 'duel' | 'return';
export interface GettingStarted {
  /** False once it was put away, or some days after everything was done. */
  show: boolean;
  /** When each step was done, or null. Always these four in this order. */
  steps: { id: StartStep; done_at: string | null }[];
  first_problem: { slug: string; title: string } | null;
  /** When the last step opens. Null until something has been solved. */
  opens_at: string | null;
  /** The player's own recording to race on that day, or null when the daily problem is what is left. */
  own_recording: string | null;
}
export interface Funnel {
  signups: number; solved: number; dueled: number; returned: number;
  /** Of those who signed up long enough ago to tell. */
  next_day: { of: number; came: number }; after_a_week: { of: number; came: number };
}
export interface AdminProblem extends Omit<ProblemDetail, 'samples' | 'has_editorial'> {
  is_published: boolean; editorial: string | null; float_tolerance: number;
  checker_language: LanguageId | null; checker_source: string | null;
  reference_language: LanguageId | null; reference_source: string | null;
  generator_language: LanguageId | null; generator_source: string | null;
  test_case_count: number; created_at: string; updated_at: string;
}
export interface AdminTestCase {
  id: string; input_data: string; expected_output: string; is_sample: boolean; explanation: string | null;
  order_index: number;
}

export interface SubmissionListItem {
  id: string; problem: { slug: string; title: string }; language: LanguageId; status: SubmissionStatus; score: number;
  passed_tests: number; total_tests: number; exec_time_ms: number | null; memory_used_mb: number | null;
  submitted_at: string; duel_code: string | null;
}
export interface TestResult {
  index: number; status: Verdict; exec_time_ms: number | null; memory_used_mb: number | null; is_sample: boolean;
  /** Present only for sample tests (or admins). Hidden test data never leaves the server. */
  input?: string; expected?: string; actual?: string; stderr?: string;
}
export interface SubmissionDetail extends SubmissionListItem {
  user: { id: string; username: string } | null;
  source_code: string; judge_output: string | null; judged_at: string | null; results: TestResult[];
  /** While queued: how many the judge takes first. Null when it is not waiting or not known. */
  ahead: number | null;
}

export type RunMode = 'samples' | 'custom' | 'stress';
export interface RunCase {
  index: number;
  /** `null` when there was nothing to compare against (custom input). */
  verdict: Verdict | null;
  exec_time_ms: number; memory_used_mb: number; input: string; expected: string | null; actual: string;
  stderr: string; exit_code: number | null;
}
export interface RunResult {
  id: string; mode: RunMode; status: 'queued' | 'running' | 'done' | 'failed';
  /** Set when a program failed to compile; `which` names the culprit in stress mode. */
  compile_error: { which: 'solution' | 'brute' | 'generator'; output: string } | null;
  cases: RunCase[];
  stress: { rounds_done: number; rounds_total: number; counterexample: RunCase | null; note: string | null } | null;
  error: string | null;
  /** Only when asked for over HTTP while queued. See SubmissionDetail. */
  ahead?: number | null;
}

export type DuelStatus = 'WAITING' | 'ONGOING' | 'FINISHED' | 'CANCELLED';
/** `countdown` is an ONGOING duel whose start time has not arrived; the problem is still secret. */
export type DuelPhase = 'lobby' | 'countdown' | 'live' | 'finished' | 'cancelled';
export type DuelEndReason = 'SOLVED' | 'TIMEOUT' | 'RESIGNATION' | 'ABANDONED' | 'CANCELLED';
/** Stands for a player's id wherever a recording takes the second seat. It may be a recording of yourself. */
export const GHOST_ID = 'ghost';
/** The name to show for a player. A recording never goes by the bare name of the person in it, who may even be the reader. */
export const shownName = (p: { username: string; ghost: object | null }) => (p.ghost && p.username !== 'A recording' ? `${p.username} (recording)` : p.username);
export interface DuelPlayer extends PlayerBrief {
  /** Set when this is a recording, not a person who is here. Name and date are withheld during the countdown, because they would lead to the problem. */
  ghost: { recorded_at: string | null } | null;
  seat: number; is_host: boolean; connected: boolean;
  /** When the player's last connection dropped, or null while connected. */
  disconnected_at: string | null;
  passed_tests: number; total_tests: number; attempts: number; last_verdict: SubmissionStatus | null;
  /** Only once finished. */
  rating_change: number | null;
}
export interface DuelView {
  id: string; code: string; phase: DuelPhase; status: DuelStatus; difficulty: Difficulty; duration_mins: number;
  rated: boolean; source: 'LOBBY' | 'MATCHMAKING'; allow_spectators: boolean;
  /** One person, alone or against a recording. */
  solo: boolean;
  /** Withheld until the countdown ends. */
  problem: { id: string; slug: string; title: string } | null;
  players: DuelPlayer[]; spectators: number;
  created_at: string; starts_at: string | null; ends_at: string | null; ended_at: string | null;
  winner_id: string | null; end_reason: DuelEndReason | null;
  rematch: { offered_by: string[]; next_code: string | null };
  /** Server clock when this view was built; use it to correct local countdowns. */
  server_time: string;
}
export interface LiveDuel {
  code: string; players: { username: string; rating: number; passed_tests: number; total_tests: number }[];
  problem_title: string; difficulty: Difficulty; rated: boolean; ends_at: string; spectators: number;
}
export interface DuelTimelineEvent {
  /** Milliseconds since the duel started. */
  at_ms: number; user_id: string | null;
  type: 'started' | 'submitted' | 'judged' | 'disconnected' | 'reconnected' | 'resigned' | 'finished';
  status?: SubmissionStatus; passed_tests?: number; total_tests?: number;
}
/** What a run would be right now. The problem and whose recording it is stay secret until it starts. */
export interface GhostOffer { recording: boolean; difficulty: Difficulty }
export interface RecordingSettings { ghosts_allowed: boolean }
export interface DuelRecapPlayer extends PlayerBrief {
  ghost: { recorded_at: string } | null;
  is_winner: boolean; result: 'win' | 'loss' | 'tie'; rating_before: number; rating_after: number; rating_change: number;
  attempts: number; best_passed: number; total_tests: number; solved_at_ms: number | null;
  best: { language: LanguageId; status: SubmissionStatus; exec_time_ms: number | null; memory_used_mb: number | null } | null;
  /** Null for signed-out visitors. */
  source_code: string | null;
}
export interface DuelRecap {
  code: string; problem: { slug: string; title: string; difficulty: Difficulty } | null; rated: boolean; solo: boolean;
  duration_mins: number; elapsed_ms: number; started_at: string; ended_at: string;
  end_reason: DuelEndReason; winner_id: string | null; players: DuelRecapPlayer[]; timeline: DuelTimelineEvent[];
  has_replay: boolean;
  /** The caller is in a duel that this code could help with, so it is withheld until that is over. */
  code_locked: boolean;
}
export interface DuelReplay {
  duration_ms: number;
  tracks: { user_id: string; username: string; frames: { at_ms: number; language: LanguageId; source: string }[] }[];
}

export interface QueueStatus {
  in_queue: boolean; mode: QueueMode | null; joined_at: string | null; players_waiting: Record<QueueMode, number>;
  rating_window: number | null;
}

export interface Season { number: number; name: string; starts_at: string; ends_at: string; is_active: boolean }
export interface LeaderboardEntry {
  rank: number; username: string; rating: number; rd: number; wins: number; losses: number; draws: number;
  provisional: boolean;
}
export interface Leaderboard extends Page<LeaderboardEntry> { season: Season | null; me: LeaderboardEntry | null }

export interface MatchRecord {
  code: string; opponent: string | null; result: 'win' | 'loss' | 'tie'; rated: boolean; rating_change: number;
  rating_after: number; problem_title: string | null; played_at: string;
}
export interface Profile {
  user: { id: string; username: string; role: Role; bio: string | null; created_at: string };
  rating: number; rd: number; peak_rating: number; provisional: boolean; rank: number | null;
  duels: { wins: number; losses: number; draws: number };
  stats: {
    submissions: number; accepted: number; accuracy: number; solved: Record<Difficulty, number>;
    totals: Record<Difficulty, number>; streak: number; best_streak: number;
  };
  /** The player's own date. Their activity ends there. */
  today: string;
  /** Submissions per day (YYYY-MM-DD) over the last year, by the player's own days. */
  activity: Record<string, number>;
  tag_mastery: { tag: string; solved: number; attempted: number; total: number }[];
  rating_history: { at: string; rating: number; change: number; code: string }[];
  recent_submissions: SubmissionListItem[]; recent_duels: MatchRecord[];
  achievements: { id: AchievementId; earned_at: string }[];
}

export interface QueueCounts {
  name: string; paused: boolean; waiting: number; active: number; delayed: number; failed: number; completed: number;
}
export interface AdminOverview {
  users: number; problems: number; published_problems: number; submissions_24h: number; accepted_24h: number;
  live_duels: number; duels_24h: number; online: number; open_reports: number; queues: QueueCounts[];
  workers: { id: string; hostname: string; active: number; concurrency: number; started_at: string; last_seen: string }[];
  verdicts_24h: { status: SubmissionStatus; count: number }[];
  /** Hourly submission counts for the last 24 hours, oldest first. */
  hourly: { hour: string; submissions: number }[];
  /** What became of new players: of the last 30 days, and of all time. */
  funnel: { recent: Funnel; all: Funnel };
}
export interface AdminUser extends SessionUser { is_banned: boolean; created_at: string; submissions: number }
export interface IntegrityReport {
  duel_code: string; played_at: string; rated: boolean; user: { id: string; username: string; won: boolean };
  signals: { kind: IntegrityKind; count: number; total: number }[];
  /** Largest single paste as a share of the final solution's length, 0 to 1. */
  largest_paste_ratio: number | null;
  /** 0-100. A prompt to look at the replay, never an automatic sanction. */
  attention: number;
}
