import type { ApiErrorBody } from '@codeduel/shared';
import { ApiError, bootSession, refreshSession, tokenStore } from './auth';
import { API_URL } from './env';

export { ApiError };

type Query = Record<string, string | number | boolean | null | undefined>;
interface Options {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Query;
  signal?: AbortSignal;
}

function buildUrl(path: string, query?: Query) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined && v !== null && v !== '') params.set(k, String(v));
  const qs = params.toString();
  return `${API_URL}/api${path}${qs ? `?${qs}` : ''}`;
}

async function send(path: string, { method = 'GET', body, query, signal }: Options): Promise<Response> {
  const token = tokenStore.get();
  try {
    return await fetch(buildUrl(path, query), {
      method,
      credentials: 'include',
      signal: signal ?? null,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e;
    throw new ApiError(0, 'NETWORK', 'Could not reach the CodeDuel API. Check your connection and try again.');
  }
}

async function toError(res: Response): Promise<ApiError> {
  const retryAfter = Number(res.headers.get('Retry-After')) || null;
  const parsed = (await res.json().catch(() => null)) as ApiErrorBody | null;
  if (parsed?.error) {
    return new ApiError(res.status, parsed.error.code, parsed.error.message, parsed.error.details, retryAfter);
  }
  return new ApiError(res.status, 'INTERNAL', `The API answered with status ${res.status}. Try again in a moment.`);
}

export async function api<T = void>(path: string, options: Options = {}): Promise<T> {
  await bootSession();
  let res = await send(path, options);
  // Only an expired session is worth a refresh. A wrong password is also a 401 and must reach the form.
  if (res.status === 401 && tokenStore.get() && !path.startsWith('/auth/login')) {
    const error = await toError(res);
    if (error.code === 'INVALID_CREDENTIALS' || !(await refreshSession())) throw error;
    res = await send(path, options);
  }
  if (!res.ok) throw await toError(res);
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

/** One sentence a person can act on, whatever was thrown. */
export function describeError(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.code === 'RATE_LIMITED' && e.retryAfter) return `${e.message} Try again in ${e.retryAfter} s.`;
    const detail = e.details[0];
    return detail && e.code === 'VALIDATION' ? `${detail.path ? `${detail.path}: ` : ''}${detail.message}` : e.message;
  }
  return e instanceof Error ? e.message : 'Something went wrong. Try again.';
}
