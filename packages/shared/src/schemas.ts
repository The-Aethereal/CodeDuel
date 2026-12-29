import { z } from 'zod';
import { CHECKER_TYPES } from './checkers';
import { isTimeZone } from './days';
import { LANGUAGE_IDS } from './languages';
import { PROVIDERS } from './providers';
import { SUBMISSION_STATUSES } from './verdicts';

/** Request contracts. The API validates with these and the web app infers its payload types. */

export const LIMITS = {
  sourceBytes: 64 * 1024,
  customInputBytes: 256 * 1024,
  testCaseBytes: 4 * 1024 * 1024,
  bulkCases: 500,
  snapshotIntervalMs: 4_000,
  snapshotsPerPlayer: 600,
  countdownMs: 5_000,
  matchCountdownMs: 10_000,
  claimAfterMs: 90_000,
  /** How long a claim waits for the verdict on what the absent player had submitted. Past this the judge counts as stuck. */
  claimVerdictWaitMs: 5 * 60_000,
  ratedPairPerDay: 3,
  /** Length of a run without a recording. */
  soloMins: 30,
  /** How long someone waits in the queue before a recording is offered to them. */
  ghostOfferAfterMs: 20_000,
} as const;

const bytes = (max: number, what: string) =>
  z.string().refine((s) => new TextEncoder().encode(s).length <= max, {
    message: `${what} is larger than ${Math.floor(max / 1024)} KB`,
  });

export const difficultySchema = z.enum(['easy', 'medium', 'hard']);
export type Difficulty = z.infer<typeof difficultySchema>;
export const languageSchema = z.enum(LANGUAGE_IDS);
export const sourceSchema = bytes(LIMITS.sourceBytes, 'Source code').refine((s) => s.trim() !== '', {
  message: 'Source code is empty',
});
export const idParam = z.object({ id: z.uuid() });
export const slugSchema = z
  .string()
  .min(2)
  .max(100)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, digits and single hyphens');
export const slugParam = z.object({ slug: slugSchema });
/** No 0/O/1/I/L: codes get read aloud. Older rooms used the full alphabet, so parsing stays lenient. */
export const ROOM_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const roomCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{4,8}$/, 'Room codes are 6 letters or digits');
export const codeParam = z.object({ code: roomCodeSchema });
/** Names of erased accounts. Nobody else may look like one. */
export const DELETED_PREFIX = 'deleted_';
/** Names that would pass for whoever runs the site. Digits and underscores in them do not help. */
const OFFICIAL = /^(admins?|administrators?|moderators?|mod|support|staff|official|system|ghost)$/;
const OFFICIAL_PART = /(^|_)(admins?|administrators?|moderators?|support|staff|official)(_|$)|codeduel/;
const LETTERS: Record<string, string> = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't' };
/** Read once with the digits as the letters they look like, and once without them. */
const looksOfficial = (name: string) =>
  [name.replace(/\d/g, (d) => LETTERS[d] ?? ''), name.replace(/\d/g, '')].map((s) => s.toLowerCase().replace(/^_+|_+$/g, '')).some((s) => OFFICIAL.test(s) || OFFICIAL_PART.test(s));
export const usernameSchema = z
  .string()
  .trim()
  .min(3, 'At least 3 characters')
  .max(20, 'At most 20 characters')
  .regex(/^[A-Za-z0-9_]+$/, 'Letters, digits and underscores only')
  .refine((s) => !looksOfficial(s), { message: 'That name looks like an official account. Choose another' })
  .refine((s) => !s.toLowerCase().startsWith(DELETED_PREFIX), { message: 'Names of deleted accounts look like this. Choose another' });
export const usernameParam = z.object({ username: z.string().min(1).max(50) });
export const passwordSchema = z
  .string()
  .min(8, 'At least 8 characters')
  // bcrypt silently ignores everything after 72 bytes, so longer passwords must be refused.
  .refine((s) => new TextEncoder().encode(s).length <= 72, { message: 'At most 72 bytes' });
const pageQuery = {
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
};

// ── Auth ────────────────────────────────────────────────────────────────────────────────────────
export const signupSchema = z.object({
  email: z.email().max(255).trim().toLowerCase(),
  username: usernameSchema,
  password: passwordSchema,
});
export const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Enter your email or username').max(255),
  password: z.string().min(1, 'Enter your password').max(200),
});
export const changePasswordSchema = z.object({
  /** Left out only by accounts that have no password yet. */
  current_password: z.string().min(1).max(200).optional(),
  new_password: passwordSchema,
});
export const forgotPasswordSchema = z.object({ email: z.string().trim().toLowerCase().pipe(z.email('Enter an email address').max(255)) });
export const resetPasswordSchema = z.object({ token: z.string().regex(/^[\w-]{43}$/, 'This link is not complete'), new_password: passwordSchema });
export const deleteAccountSchema = z.object({
  /** Typed out, so that nobody deletes an account by a stray click. */
  username: z.string().trim().min(1).max(50),
  /** Left out only by accounts that have no password. */
  password: z.string().min(1).max(200).optional(),
});
export const providerParam = z.object({ provider: z.enum(PROVIDERS.map((p) => p.id)) });
export const startOAuthSchema = z.object({
  /** A path on this site, never another address. */
  next: z.string().max(500).regex(/^\/(?![/\\])[^\p{Cc}]*$/u, 'Must be a path').default('/problems'),
  link: z.boolean().default(false),
});
export const oauthCallbackQuery = z.object({
  code: z.string().max(2000).optional(), state: z.string().max(200).optional(), error: z.string().max(200).optional(),
});
export const finishOAuthSchema = z.object({ username: usernameSchema });
export const timeZoneSchema = z.string().min(1).max(64).refine(isTimeZone, { message: 'Unknown time zone' });
export const visitSchema = z.object({ time_zone: timeZoneSchema });
export const gettingStartedSchema = z.object({ dismissed: z.boolean() });
export const updateMeSchema = z.object({ bio: z.string().trim().max(280).nullable() });

// ── Problems ────────────────────────────────────────────────────────────────────────────────────
export const problemListQuery = z.object({
  search: z.string().trim().max(100).optional(),
  difficulty: difficultySchema.optional(),
  status: z.enum(['solved', 'attempted', 'unsolved']).optional(),
  /** Comma-separated tag names; a problem must carry all of them. */
  tags: z.string().max(300).optional(),
  sort: z.enum(['newest', 'title', 'difficulty', 'acceptance']).default('newest'),
  ...pageQuery,
});
/** Visitors have no account that knows their day, so the browser says. */
export const dailyQuery = z.object({ tz: timeZoneSchema.optional() });
const problemFields = z.object({
  title: z.string().trim().min(2).max(255),
  slug: slugSchema,
  description: z.string().min(1).max(50_000),
  input_format: z.string().max(10_000).nullish(),
  output_format: z.string().max(10_000).nullish(),
  constraints: z.string().max(10_000).nullish(),
  editorial: z.string().max(100_000).nullish(),
  difficulty: difficultySchema,
  time_limit_ms: z.number().int().min(100).max(15_000),
  memory_limit_mb: z.number().int().min(16).max(1024),
  is_published: z.boolean(),
  checker_type: z.enum(CHECKER_TYPES),
  float_tolerance: z.number().min(1e-12).max(1),
  checker_language: languageSchema.nullish(),
  checker_source: bytes(LIMITS.sourceBytes, 'Checker').nullish(),
  reference_language: languageSchema.nullish(),
  reference_source: bytes(LIMITS.sourceBytes, 'Reference solution').nullish(),
  generator_language: languageSchema.nullish(),
  generator_source: bytes(LIMITS.sourceBytes, 'Generator').nullish(),
  tag_ids: z.array(z.uuid()).max(12),
});
export const createProblemSchema = problemFields
  .partial()
  .required({ title: true, slug: true, description: true, difficulty: true });
export const updateProblemSchema = problemFields.partial();
const testCaseFields = z.object({
  input_data: bytes(LIMITS.testCaseBytes, 'Input'),
  expected_output: bytes(LIMITS.testCaseBytes, 'Expected output'),
  is_sample: z.boolean().default(false),
  explanation: z.string().max(5_000).nullish(),
});
export const createTestCaseSchema = testCaseFields;
// Without the default: `.partial()` keeps defaults alive, so editing only the input would clear `is_sample`.
export const updateTestCaseSchema = testCaseFields.extend({ is_sample: z.boolean() }).partial();
export const bulkTestCasesSchema = z.object({
  mode: z.enum(['append', 'replace']),
  cases: z.array(testCaseFields).min(1).max(LIMITS.bulkCases),
});
export const reorderSchema = z.object({ ids: z.array(z.uuid()).min(1).max(1000) });
export const createTagSchema = z.object({ name: z.string().trim().toLowerCase().min(2).max(40) });

// ── Submissions and runs ────────────────────────────────────────────────────────────────────────
export const createSubmissionSchema = z.object({
  problem_id: z.uuid(),
  language: languageSchema,
  source_code: sourceSchema,
  duel_code: roomCodeSchema.optional(),
});
export const submissionListQuery = z.object({
  problem_id: z.uuid().optional(),
  status: z.enum(SUBMISSION_STATUSES).optional(),
  ...pageQuery,
});
const codeSchema = z.object({ language: languageSchema, source: sourceSchema });
/**
 * `samples`: run against the problem's sample tests. `custom`: run on given inputs, no verdict
 * unless `expected` is supplied. `stress`: feed random generator output to both programs until they
 * disagree.
 */
export const createRunSchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('samples'), problem_id: z.uuid(), ...codeSchema.shape }),
  z.object({
    mode: z.literal('custom'),
    problem_id: z.uuid().optional(),
    ...codeSchema.shape,
    inputs: z.array(bytes(LIMITS.customInputBytes, 'Input')).min(1).max(100),
  }),
  z.object({
    mode: z.literal('stress'),
    problem_id: z.uuid().optional(),
    ...codeSchema.shape,
    brute: codeSchema,
    /** Receives the round number (its random seed) on stdin and prints one test input. */
    generator: codeSchema,
    rounds: z.number().int().min(1).max(200).default(50),
  }),
]);

// ── Duels ───────────────────────────────────────────────────────────────────────────────────────
export const createDuelSchema = z.object({
  difficulty: difficultySchema,
  duration_mins: z.number().int().min(5).max(120).default(30),
  rated: z.boolean().default(false),
  allow_spectators: z.boolean().default(true),
});
export const joinDuelSchema = z.object({ code: roomCodeSchema });
/** The player says what they want and gets that or an error, never the other kind instead. */
export const startGhostSchema = z.union([
  /** Race your own recording in this duel or run. */
  z.object({ own: roomCodeSchema }),
  /** Race somebody else's, which the server picks, or run against the clock. */
  z.object({ recording: z.boolean() }),
]);
export type StartRunInput = z.output<typeof startGhostSchema>;
export const recordingSettingsSchema = z.object({ ghosts_allowed: z.boolean() });
export const joinQueueSchema = z.object({ mode: z.enum(['ranked', 'casual']) });
export const leaderboardQuery = z.object({
  /** `all` for the all-time ladder, otherwise a season number; defaults to the running season. */
  season: z.union([z.literal('all'), z.literal('current'), z.coerce.number().int().min(1)]).default('current'),
  ...pageQuery,
});

// ── Admin ───────────────────────────────────────────────────────────────────────────────────────
export const adminUserQuery = z.object({ search: z.string().trim().max(100).optional(), ...pageQuery });
export const adminUpdateUserSchema = z.object({
  role: z.enum(['admin', 'participant']).optional(),
  is_banned: z.boolean().optional(),
});
export const queueActionParam = z.object({
  name: z.enum(['submission-queue', 'run-queue', 'duel-clock']),
  action: z.enum(['pause', 'resume', 'retry-failed', 'clean-failed']),
});

// ── Socket payloads ─────────────────────────────────────────────────────────────────────────────
export const snapshotSchema = z.object({
  code: roomCodeSchema,
  language: languageSchema,
  source: bytes(LIMITS.sourceBytes, 'Snapshot'),
});
export const INTEGRITY_KINDS = ['paste', 'blur', 'fullscreen_exit', 'multi_tab'] as const;
export type IntegrityKind = (typeof INTEGRITY_KINDS)[number];
export const integritySchema = z.object({
  code: roomCodeSchema,
  kind: z.enum(INTEGRITY_KINDS),
  /** Characters pasted, or milliseconds away. Never the pasted text itself. */
  amount: z.number().int().min(0).max(10_000_000),
});

export type SignupInput = z.input<typeof signupSchema>;
export type LoginInput = z.input<typeof loginSchema>;
export type ProblemListQuery = z.input<typeof problemListQuery>;
export type CreateProblemInput = z.input<typeof createProblemSchema>;
export type UpdateProblemInput = z.input<typeof updateProblemSchema>;
export type TestCaseInput = z.input<typeof createTestCaseSchema>;
export type BulkTestCasesInput = z.input<typeof bulkTestCasesSchema>;
export type CreateSubmissionInput = z.input<typeof createSubmissionSchema>;
export type CreateRunInput = z.input<typeof createRunSchema>;
export type CreateDuelInput = z.input<typeof createDuelSchema>;
export type QueueMode = z.infer<typeof joinQueueSchema>['mode'];
