'use client';

import type {
  AdminOverview, AdminProblem, AdminTestCase, AdminUser, AuthSession, BulkTestCasesInput, CreateDuelInput, CreateProblemInput,
  AdminReport, AdminReports, AnswerReportInput, CreateReportInput, CreateRunInput, CreateSubmissionInput, Report, DailyChallenge, DuelRecap, DuelReplay, DuelView, GettingStarted, GhostOffer, IntegrityReport, Leaderboard, LiveDuel,
  LoginInput, Page, ProblemDetail, ProblemListItem, ProblemListQuery, Profile, QueueCounts, QueueMode, QueueStatus, RunResult,
  Season, SessionUser, SignupInput, StartRunInput, SubmissionDetail, SubmissionListItem, Tag, TestCaseInput, UpdateProblemInput,
} from '@codeduel/shared';
import { keepPreviousData, queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from './api';
import { clearSession, setSession, type Session } from './auth';
import { useSession } from './use-session';

/** Who is asking is part of the key: solve states and ranks differ per user. */
const viewer = (s: Session) => s.user?.id ?? 'anon';
const nullOn404 = (e: unknown) => {
  if (e instanceof ApiError && e.status === 404) return null;
  throw e;
};

export const browserZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export const keys = {
  start: ['start'] as const,
  problems: ['problems'] as const,
  submissions: ['submissions'] as const,
  activeDuel: ['duels', 'active'] as const,
  queue: ['matchmaking'] as const,
  duel: (code: string) => ['duel', code] as const,
  profile: (name: string) => ['profile', name.toLowerCase()] as const,
  admin: ['admin'] as const,
};

// ── Auth ────────────────────────────────────────────────────────────────────────────────────────
export function useAuthMutation(kind: 'login' | 'signup') {
  return useMutation({
    mutationFn: (body: LoginInput | SignupInput) => api<AuthSession>(`/auth/${kind}`, { method: 'POST', body }),
    onSuccess: (s) => setSession(s, true),
  });
}
export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (everywhere: boolean) => api(everywhere ? '/auth/logout-all' : '/auth/logout', { method: 'POST' }),
    // Signing out locally must work even when the API is down.
    onSettled: () => {
      clearSession(true);
      qc.clear();
    },
  });
}

// ── Problems ────────────────────────────────────────────────────────────────────────────────────
export function useProblems(query: ProblemListQuery) {
  const s = useSession();
  return useQuery({
    queryKey: [...keys.problems, 'list', viewer(s), query],
    queryFn: ({ signal }) => api<Page<ProblemListItem>>('/problems', { query: query as Record<string, string>, signal }),
    enabled: s.status !== 'loading',
    placeholderData: keepPreviousData,
  });
}
export function useProblem(slug: string | undefined, initialData?: ProblemDetail | null) {
  const s = useSession();
  return useQuery({
    queryKey: [...keys.problems, 'detail', viewer(s), slug],
    queryFn: ({ signal }) => api<ProblemDetail>(`/problems/${slug}`, { signal }),
    enabled: !!slug && s.status !== 'loading',
    placeholderData: initialData ?? undefined,
    staleTime: 5 * 60_000,
  });
}
export const useDaily = () => {
  const s = useSession();
  return useQuery({
    queryKey: [...keys.problems, 'daily', viewer(s)],
    // The account knows where a player's day begins. For a visitor the browser says it.
    queryFn: ({ signal }) => api<DailyChallenge | null>('/problems/daily', { signal, query: s.user ? {} : { tz: browserZone() } }).catch(nullOn404),
    enabled: s.status !== 'loading',
    // A page left open over midnight shows the new day's problem, not yesterday's.
    refetchInterval: (q) => (q.state.data ? Math.max(5_000, Date.parse(q.state.data.next_at) - Date.now() + 1_000) : false),
  });
};
export const useTags = () =>
  useQuery({ queryKey: ['tags'], queryFn: () => api<Tag[]>('/tags'), staleTime: 10 * 60_000 });
export const useEditorial = (slug: string, enabled: boolean) =>
  useQuery({
    queryKey: [...keys.problems, 'editorial', slug],
    queryFn: () => api<{ content: string }>(`/problems/${slug}/editorial`),
    enabled,
    staleTime: Infinity,
  });

// ── First days ──────────────────────────────────────────────────────────────────────────────────
export function useStart() {
  const s = useSession();
  return useQuery({ queryKey: [...keys.start, viewer(s)], queryFn: () => api<GettingStarted>('/users/me/start'), enabled: s.status === 'authenticated' });
}
export function usePutStartAway() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<GettingStarted>('/users/me/start', { method: 'PATCH', body: { dismissed: true } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.start }),
  });
}

// ── Submissions and runs ────────────────────────────────────────────────────────────────────────
export function useSubmissions(problemId: string | undefined, page = 1, limit = 25) {
  const s = useSession();
  return useQuery({
    queryKey: [...keys.submissions, 'list', viewer(s), problemId, page, limit],
    queryFn: () => api<Page<SubmissionListItem>>('/submissions', { query: { problem_id: problemId, page, limit } }),
    enabled: s.status === 'authenticated' && !!problemId,
    placeholderData: keepPreviousData,
  });
}
export const submissionOptions = (id: string) =>
  queryOptions({ queryKey: [...keys.submissions, 'detail', id], queryFn: () => api<SubmissionDetail>(`/submissions/${id}`) });
export const createSubmission = (body: CreateSubmissionInput) =>
  api<{ submission_id: string; status: string }>('/submissions', { method: 'POST', body });
export const createRun = (body: CreateRunInput) => api<{ run_id: string }>('/runs', { method: 'POST', body });
export const getRun = (id: string) => api<RunResult>(`/runs/${id}`);

// ── Duels ───────────────────────────────────────────────────────────────────────────────────────
export function useActiveDuel() {
  const s = useSession();
  return useQuery({
    queryKey: [...keys.activeDuel, viewer(s)],
    queryFn: () =>
      api<DuelView | null>('/duels/active'),
    enabled: s.status === 'authenticated',
    // Off the duel page nothing announces its end, so ask more often while there is one.
    refetchInterval: (q) => (q.state.data ? 10_000 : 60_000),
  });
}
export const useLiveDuels = (initialData?: LiveDuel[] | null, every = 6_000) =>
  useQuery({
    queryKey: ['duels', 'live'],
    queryFn: () => api<LiveDuel[]>('/duels/live'),
    placeholderData: initialData ?? undefined,
    refetchInterval: every,
  });
export const fetchDuel = (code: string) => api<DuelView>(`/duels/${code}`);
export type DuelAction = 'start' | 'leave' | 'resign' | 'claim' | 'rematch';
export const duelAction = (code: string, action: DuelAction) =>
  api<DuelView | undefined>(`/duels/${code}/${action}`, { method: 'POST' });
export function useCreateDuel() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateDuelInput) => api<DuelView>('/duels', { method: 'POST', body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.activeDuel }),
  });
}
export function useJoinDuel() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => api<DuelView>('/duels/join', { method: 'POST', body: { code } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.activeDuel }),
  });
}
export function useRecap(code: string, initialData: DuelRecap | null) {
  const s = useSession();
  return useQuery({
    queryKey: ['recap', code, viewer(s)],
    queryFn: () => api<DuelRecap>(`/duels/${code}/recap`),
    enabled: s.status !== 'loading',
    placeholderData: initialData ?? undefined,
    // Finished duels do not change, but code that was withheld during a duel opens again after it.
    staleTime: (q) => (q.state.data?.code_locked ? 0 : Infinity),
  });
}
export const useReplay = (code: string, enabled: boolean) =>
  useQuery({
    queryKey: ['replay', code],
    queryFn: () => api<DuelReplay>(`/duels/${code}/replay`),
    enabled,
    staleTime: Infinity,
  });

export function useGhostOffer() {
  const s = useSession();
  return useQuery({ queryKey: ['ghosts', viewer(s)], queryFn: () => api<GhostOffer>('/ghosts'), enabled: s.status === 'authenticated' });
}
/** `onStart` belongs to the mutation and not to the click: the button goes away as soon as the run is known, and a callback given to `mutate` would go with it. */
export function useStartRun(onStart: (run: DuelView) => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (want: StartRunInput) => api<DuelView>('/ghosts', { method: 'POST', body: want }),
    // What was offered may be gone. Show what there is now.
    onError: () => void qc.invalidateQueries({ queryKey: ['ghosts'] }),
    onSuccess: (run) => {
      onStart(run);
      for (const queryKey of [keys.activeDuel, keys.queue, ['ghosts']]) void qc.invalidateQueries({ queryKey });
    },
  });
}

export function useQueueStatus() {
  const s = useSession();
  return useQuery({
    queryKey: [...keys.queue, viewer(s)],
    queryFn: () => api<QueueStatus>('/matchmaking'),
    enabled: s.status === 'authenticated',
    refetchInterval: (q) => (q.state.data?.in_queue ? 4_000 : 20_000),
  });
}
export function useQueueMutations() {
  const qc = useQueryClient();
  const settle = () => qc.invalidateQueries({ queryKey: keys.queue });
  return {
    join: useMutation({
      mutationFn: (mode: QueueMode) => api<QueueStatus | undefined>('/matchmaking', { method: 'POST', body: { mode } }),
      onSettled: settle,
    }),
    leave: useMutation({ mutationFn: () => api('/matchmaking', { method: 'DELETE' }), onSettled: settle }),
  };
}

// ── Ladder and people ───────────────────────────────────────────────────────────────────────────
export function useLeaderboard(season: string, page: number, limit = 50) {
  const s = useSession();
  return useQuery({
    queryKey: ['leaderboard', viewer(s), season, page, limit],
    queryFn: () => api<Leaderboard>('/leaderboard', { query: { season, page, limit } }),
    enabled: s.status !== 'loading',
    placeholderData: keepPreviousData,
  });
}
export const useSeasons = () =>
  useQuery({
    queryKey: ['seasons'],
    queryFn: () => api<Season[]>('/seasons'),
    staleTime: 10 * 60_000,
  });
export const useProfile = (username: string) =>
  useQuery({ queryKey: keys.profile(username), enabled: username !== '', queryFn: () => api<Profile>(`/users/${encodeURIComponent(username)}`) });

// ── Admin ───────────────────────────────────────────────────────────────────────────────────────
const post = <T = void,>(path: string, body?: unknown) => api<T>(`/admin${path}`, { method: 'POST', body });

export const useOverview = () =>
  useQuery({ queryKey: [...keys.admin, 'overview'], queryFn: () => api<AdminOverview>('/admin/overview'), refetchInterval: 5_000 });
export const useAdminProblems = (query: { search?: string; page: number; limit: number }) =>
  useQuery({
    queryKey: [...keys.admin, 'problems', query],
    queryFn: () => api<Page<AdminProblem>>('/admin/problems', { query }),
    placeholderData: keepPreviousData,
  });
export const useAdminProblem = (id: string) =>
  useQuery({ queryKey: [...keys.admin, 'problem', id], queryFn: () => api<AdminProblem>(`/admin/problems/${id}`) });
export const useAdminTests = (id: string) =>
  useQuery({
    queryKey: [...keys.admin, 'tests', id],
    queryFn: () => api<AdminTestCase[]>(`/admin/problems/${id}/testcases`),
  });
export const useAdminUsers = (query: { search?: string; page: number; limit: number }) =>
  useQuery({
    queryKey: [...keys.admin, 'users', query],
    queryFn: () => api<Page<AdminUser>>('/admin/users', { query }),
    placeholderData: keepPreviousData,
  });
export function useReports(enabled: boolean) {
  const s = useSession();
  return useQuery({ queryKey: ['reports', viewer(s)], queryFn: () => api<Report[]>('/reports'), enabled: enabled && s.status === 'authenticated' });
}
export function useSendReport() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (body: CreateReportInput) => api<Report>('/reports', { method: 'POST', body }), onSuccess: () => qc.invalidateQueries({ queryKey: ['reports'] }) });
}
export const useAdminReports = (state: 'open' | 'answered', page: number) =>
  useQuery({ queryKey: [...keys.admin, 'reports', state, page], queryFn: () => api<AdminReports>('/admin/reports', { query: { state, page } }), placeholderData: keepPreviousData });
export function useAnswerReport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: AnswerReportInput & { id: string }) => api<AdminReport>(`/admin/reports/${id}`, { method: 'PATCH', body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.admin }),
  });
}
export const useIntegrity = (page: number, limit = 50) =>
  useQuery({
    queryKey: [...keys.admin, 'integrity', page, limit],
    queryFn: () => api<Page<IntegrityReport>>('/admin/integrity', { query: { page, limit } }),
    placeholderData: keepPreviousData,
  });

export const adminApi = {
  createProblem: (body: CreateProblemInput) => post<AdminProblem>('/problems', body),
  updateProblem: (id: string, body: UpdateProblemInput) => api<AdminProblem>(`/admin/problems/${id}`, { method: 'PATCH', body }),
  deleteProblem: (id: string) => api(`/admin/problems/${id}`, { method: 'DELETE' }),
  rejudge: (id: string) => post<{ requeued: number }>(`/problems/${id}/rejudge`),
  createTest: (id: string, body: TestCaseInput) => post<AdminTestCase>(`/problems/${id}/testcases`, body),
  bulkTests: (id: string, body: BulkTestCasesInput) => post<{ created: number; total: number }>(`/problems/${id}/testcases/bulk`, body),
  reorderTests: (id: string, ids: string[]) => post(`/problems/${id}/testcases/reorder`, { ids }),
  updateTest: (id: string, body: Partial<TestCaseInput>) => api<AdminTestCase>(`/admin/testcases/${id}`, { method: 'PATCH', body }),
  deleteTest: (id: string) => api(`/admin/testcases/${id}`, { method: 'DELETE' }),
  queueAction: (name: QueueCounts['name'], action: 'pause' | 'resume' | 'retry-failed' | 'clean-failed') =>
    post(`/queues/${name}/${action}`),
  queuesSession: () => post<{ url: string; expires_in: number }>('/queues-session'),
  updateUser: (id: string, body: { role?: SessionUser['role']; is_banned?: boolean }) =>
    api<AdminUser>(`/admin/users/${id}`, { method: 'PATCH', body }),
  createTag: (name: string) => api<Tag>('/tags', { method: 'POST', body: { name } }),
};
