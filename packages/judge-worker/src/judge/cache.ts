import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readdir, readFile, rename, rm, stat, utimes, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { cacheLookups } from '../metrics';

/**
 * Compiled programs on the worker's disk, addressed by everything that influenced them.
 *
 * Deliberately not a ccache volume mounted into the compile containers: they run untrusted input
 * through a compiler, and one that escaped into a shared cache could plant an object file for
 * somebody else's submission. Here only the worker reads and writes, and a program can only ever
 * be stored under the hash of its own source.
 */
export class ArtifactCache {
  /** Insertion order is recency: oldest first. */
  private entries = new Map<string, number>();
  private total = 0;
  private ready: Promise<void>;

  constructor(
    private readonly dir: string,
    private readonly maxBytes: number,
  ) {
    this.ready = this.load();
    this.ready.catch(() => {}); // surfaces on first use
  }

  static key(parts: { language: string; argv: string[]; imageId: string; source: string }): string {
    // JSON keeps the parts apart; plain concatenation would let two different inputs collide.
    return createHash('sha256')
      .update(JSON.stringify([parts.language, parts.argv, parts.imageId, parts.source]))
      .digest('hex');
  }

  async get(key: string): Promise<Buffer | null> {
    await this.ready;
    const file = join(this.dir, key);
    try {
      const data = await readFile(file);
      this.remember(key, data.length);
      const now = new Date();
      await utimes(file, now, now).catch(() => {}); // recency survives restarts
      cacheLookups.inc({ result: 'hit' });
      return data;
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
      this.forget(key);
      cacheLookups.inc({ result: 'miss' });
      return null;
    }
  }

  async set(key: string, data: Buffer): Promise<void> {
    if (data.length > this.maxBytes) return;
    await this.ready;
    // Rename is atomic, so readers never see half a program, not even after a crash.
    const temp = join(this.dir, `${key}.${randomUUID()}.tmp`);
    await writeFile(temp, data);
    await rename(temp, join(this.dir, key));
    this.remember(key, data.length);
    for (const oldest of this.entries.keys()) {
      if (this.total <= this.maxBytes) break;
      this.forget(oldest);
      await rm(join(this.dir, oldest), { force: true });
    }
  }

  private remember(key: string, size: number) {
    this.forget(key);
    this.entries.set(key, size);
    this.total += size;
  }

  private forget(key: string) {
    this.total -= this.entries.get(key) ?? 0;
    this.entries.delete(key);
  }

  private async load() {
    await mkdir(this.dir, { recursive: true });
    const found: { name: string; size: number; at: number }[] = [];
    for (const name of await readdir(this.dir)) {
      const file = join(this.dir, name);
      const info = await stat(file).catch(() => null);
      if (!info?.isFile()) continue;
      if (/^[0-9a-f]{64}$/.test(name)) found.push({ name, size: info.size, at: info.mtimeMs });
      // Left by a crash. Recent ones may belong to another worker that is writing right now.
      else if (name.endsWith('.tmp') && Date.now() - info.mtimeMs > 3_600_000) await rm(file, { force: true });
    }
    for (const e of found.sort((a, b) => a.at - b.at)) this.remember(e.name, e.size);
  }
}
