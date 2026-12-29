import type { SubmissionStatus } from '@codeduel/shared';

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
const integer = new Intl.NumberFormat('en');

export const formatCount = (n: number) => (Math.abs(n) >= 10_000 ? compact.format(n) : integer.format(n));
export const formatRating = (n: number) => String(Math.round(n));
export const formatDelta = (n: number) => {
  const r = Math.round(n);
  return r > 0 ? `+${r}` : r < 0 ? `\u2212${-r}` : '\u00b10';
};
export const formatPercent = (part: number, whole: number, digits = 1) =>
  whole > 0 ? `${((part / whole) * 100).toFixed(digits)}%` : '\u2013';

/** 12:05 or 1:02:05. Negative values clamp to zero; partial seconds round up so 0:00 means over. */
export function formatClock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}
/** Elapsed time rounds down, unlike a countdown. */
export const formatElapsed = (ms: number) => formatClock(Math.floor(Math.max(0, ms) / 1000) * 1000);

export const formatMs = (ms: number | null) =>
  ms === null ? '\u2013' : ms >= 10_000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.round(ms)} ms`;
export const formatMb = (mb: number | null) => (mb === null ? '\u2013' : `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`);
export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  return n < 1024 * 1024 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`;
}

const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto', style: 'short' });
const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 31_536_000],
  ['month', 2_592_000],
  ['week', 604_800],
  ['day', 86_400],
  ['hour', 3600],
  ['minute', 60],
];
export function formatAgo(iso: string, now = Date.now()): string {
  const seconds = Math.round((Date.parse(iso) - now) / 1000);
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) return relative.format(Math.round(seconds / size), unit);
  }
  return 'just now';
}
/** When something opens, in the reader's own time: how long until then, and the day and hour it is. */
export function formatOpening(at: number, now: number): string {
  const minutes = Math.max(1, Math.round((at - now) / 60_000));
  const part = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', o).format(new Date(at));
  const left = minutes < 90 ? plural(minutes, 'minute') : plural(Math.round(minutes / 60), 'hour');
  return `${part({ weekday: 'long' })} at ${part({ hour: '2-digit', minute: '2-digit' })} your time, in ${left}`;
}
// Fixed locale and zone keep server and client markup identical.
const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
export const formatDate = (iso: string) => date.format(new Date(iso));

export type Tone = 'pass' | 'fail' | 'slow' | 'idle';
export function verdictTone(status: SubmissionStatus): Tone {
  switch (status) {
    case 'accepted':
      return 'pass';
    case 'time_limit_exceeded':
    case 'memory_limit_exceeded':
      return 'slow';
    case 'wrong_answer':
    case 'runtime_error':
    case 'compile_error':
      return 'fail';
    default:
      return 'idle';
  }
}

export const plural = (n: number, one: string, many = `${one}s`) => `${formatCount(n)} ${n === 1 ? one : many}`;
/** Says nothing to the next in line, who is about to be served. */
export const placeInQueue = (ahead: number | null | undefined) => (ahead ? `${plural(ahead, 'program')} before yours` : '');
export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** You are always on the left, in the accent colour. Everyone else sees the players in seat order. */
export const youFirst = <T extends { id: string }>(players: T[], meId: string | null | undefined): T[] =>
  players[1]?.id === meId ? players.toReversed() : players;
/** The judge ends any text it had to shorten with this note, so it must not be reused as data. */
export const isTruncated = (text: string) => text.endsWith('\n... (truncated)');
/** Only same-origin paths. `//host` and `/\host` are absolute URLs to a browser. */
export const safeNext = (next: string | null | undefined, fallback = '/problems') =>
  next && /^\/(?![/\\])/.test(next) && !/\p{Cc}/u.test(next) ? next : fallback;
