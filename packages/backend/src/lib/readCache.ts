import { prom, registry } from '@codeduel/server-kit';

const lookups = new prom.Counter({ name: 'codeduel_read_cache_total', help: 'Public reads answered from memory or loaded.', labelNames: ['result'], registers: [registry] });

interface Entry {
  value?: unknown;
  /** When the value stops being fresh. It may be served for as long again while one caller renews it. */
  freshUntil: number;
  staleUntil: number;
  loading: Promise<unknown> | null;
}

/**
 * Answers to public questions, kept in this process for a few seconds.
 *
 * Only what is the same for everyone may go in: the key has to say everything the answer depends on, and
 * who is asking is never part of it. Whoever changes something drops it here, which makes their own next
 * look correct. Other processes hear only of finished duels (server-kit/src/stale.ts). For everything
 * else twice the lifetime is the longest anyone can see something old.
 *
 * An entry is loaded once however many ask at the same time, and an expired one is renewed by a single
 * caller while the others still get the old value. Without that, every expiry of a popular page would
 * send all its readers to the database together.
 */
export class ReadCache {
  /** Oldest use first. */
  private readonly entries = new Map<string, Entry>();

  constructor(private readonly max = 500, private readonly now: () => number = Date.now) {}

  async get<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
    const entry = this.entries.get(key);
    const at = this.now();
    if (entry && entry.staleUntil > at) {
      this.entries.delete(key);
      this.entries.set(key, entry);
      if (entry.freshUntil <= at && !entry.loading) void this.renew(key, entry, ttlMs, load).catch(() => undefined); // the next caller tries again
      lookups.inc({ result: 'hit' });
      return entry.value as T;
    }
    if (entry?.loading) {
      lookups.inc({ result: 'shared' });
      return entry.loading as Promise<T>;
    }
    lookups.inc({ result: 'miss' });
    const fresh: Entry = { freshUntil: 0, staleUntil: 0, loading: null };
    this.entries.set(key, fresh);
    for (const [k, e] of this.entries) if (e.staleUntil <= at && !e.loading && e !== fresh) this.entries.delete(k);
    for (const oldest of this.entries.keys()) {
      if (this.entries.size <= this.max) break;
      this.entries.delete(oldest);
    }
    return this.renew(key, fresh, ttlMs, load);
  }

  get size(): number {
    return this.entries.size;
  }

  /** Forgets every key that starts with one of these. A load that is still running keeps its callers but is not stored. */
  drop(...prefixes: string[]): void {
    for (const key of this.entries.keys()) if (prefixes.some((p) => key.startsWith(p))) this.entries.delete(key);
  }

  private renew<T>(key: string, entry: Entry, ttlMs: number, load: () => Promise<T>): Promise<T> {
    const loading = load().then(
      (value) => {
        const at = this.now();
        Object.assign(entry, { value, freshUntil: at + ttlMs, staleUntil: at + 2 * ttlMs, loading: null });
        return value;
      },
      (err: unknown) => {
        entry.loading = null;
        // Errors are not kept: "not found" may be untrue a moment later.
        if (entry.staleUntil <= this.now() && this.entries.get(key) === entry) this.entries.delete(key);
        throw err;
      },
    );
    entry.loading = loading;
    return loading;
  }
}
