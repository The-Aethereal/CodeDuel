/**
 * A player's day starts at midnight where they are. The server's day would change at 5:30 in the morning in
 * India, so an evening and the morning after could be one day, and "tomorrow" would be wrong on screen.
 * Dates are written YYYY-MM-DD.
 */
export const DAY_MS = 86_400_000;

export function isTimeZone(name: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: name });
    return true;
  } catch {
    return false;
  }
}

const formats = new Map<string, Intl.DateTimeFormat>();
function parts(at: Date, zone: string) {
  let f = formats.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
    formats.set(zone, f);
  }
  return Object.fromEntries(f.formatToParts(at).map((p) => [p.type, p.value])) as Record<'year' | 'month' | 'day' | 'hour' | 'minute' | 'second', string>;
}

export function localDate(at: Date, zone = 'UTC'): string {
  const p = parts(at, zone);
  return `${p.year}-${p.month}-${p.day}`;
}

/** Whole days since 1970, so that dates can be counted and compared. */
export const dayNumber = (date: string) => Math.round(Date.parse(date) / DAY_MS);
export const dateOfDay = (day: number) => new Date(day * DAY_MS).toISOString().slice(0, 10);

/** The moment a date begins in a zone. */
export function startOfDay(date: string, zone = 'UTC'): Date {
  const wanted = Date.parse(date);
  let at = wanted;
  // Twice, because the offset at the first guess may be the one from before a clock change.
  for (let i = 0; i < 2; i++) {
    const p = parts(new Date(at), zone);
    at += wanted - Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  }
  // Where the clocks go forward at midnight there is no midnight: the day begins at one o'clock. The
  // guess is then an hour short of it, still on the day before.
  if (localDate(new Date(at), zone) < date) {
    const p = parts(new Date(at), zone);
    at += wanted - Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  }
  return new Date(at);
}

export const nextDay = (at: Date, zone = 'UTC') => startOfDay(dateOfDay(dayNumber(localDate(at, zone)) + 1), zone);

/**
 * Days in a row with something solved, now and at best. Up to `forgiven` missed days between two do not
 * end the row, and do not count towards it either. It is still running today as long as it could go on.
 */
export function streaks(days: number[], today: number, forgiven = 1): { current: number; best: number } {
  let [best, run, prev] = [0, 0, NaN];
  for (const day of [...new Set(days)].sort((a, b) => a - b)) {
    run = day - prev <= forgiven + 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = day;
  }
  return { current: today - prev <= forgiven + 1 ? run : 0, best };
}
