import { mkdtemp, readdir, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { effectiveLimits, LANGUAGE_IDS, type LanguageId } from '@codeduel/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ArtifactCache } from '../../src/judge/cache';
import { clip, TRUNCATED } from '../../src/judge/text';
import { classify, describeExit } from '../../src/judge/verdict';
import { RUNNERS } from '../../src/languages/runners';
import { throttle } from '../../src/processors/throttle';

describe('clip', () => {
  it('leaves short text alone and strips NUL bytes', () => {
    expect(clip('a\0b\n', 10)).toBe('ab\n');
  });
  it('cuts on a character boundary and marks the cut', () => {
    expect(clip('aéé', 4)).toBe(`aé${TRUNCATED}`);
    expect(clip('ab😀', 5)).toBe(`ab${TRUNCATED}`);
    expect(clip('abcdef', 3)).toBe(`abc${TRUNCATED}`);
  });
  it('replaces invalid UTF-8', () => {
    expect(clip(Buffer.from([0x61, 0xff]), 10)).toBe('a\ufffd');
  });
});

describe('classify', () => {
  const limits = { timeMs: 1000, memoryMb: 64 };
  const ok = {
    exitCode: 0 as number | null,
    signal: 0,
    cpuMs: 10,
    maxRssKb: 1000,
    cpuLimitHit: false,
    wallLimitHit: false,
    outOfMemory: false,
    outputLimitHit: false,
    spawnErrno: 0,
    stderr: Buffer.from(''),
  };
  it.each([
    ['clean exit', {}, null],
    ['non-zero exit', { exitCode: 1 }, 'runtime_error'],
    ['signal', { exitCode: null, signal: 11 }, 'runtime_error'],
    ['cpu limit', { cpuLimitHit: true, exitCode: null, signal: 9 }, 'time_limit_exceeded'],
    ['idling', { wallLimitHit: true, exitCode: null, signal: 9 }, 'time_limit_exceeded'],
    ['cpu burnt in child processes', { cpuMs: 1001 }, 'time_limit_exceeded'],
    ['kernel OOM kill', { outOfMemory: true, exitCode: null, signal: 9 }, 'memory_limit_exceeded'],
    ['peak over the limit', { maxRssKb: 64 * 1024 + 1 }, 'memory_limit_exceeded'],
    ['memory wins over time', { outOfMemory: true, cpuLimitHit: true }, 'memory_limit_exceeded'],
    ['endless output', { outputLimitHit: true, exitCode: null, signal: 9 }, 'runtime_error'],
    ['runtime heap limit', { exitCode: 1, stderr: Buffer.from('HEAP FULL') }, 'memory_limit_exceeded'],
    ['same words, clean exit', { stderr: Buffer.from('HEAP FULL') }, null],
  ] as const)('%s', (_name, patch, expected) => {
    expect(classify({ ...ok, ...patch }, limits, /HEAP FULL/)).toBe(expected);
  });
  it('names Linux signals on every platform', () => {
    expect(describeExit({ ...ok, exitCode: null, signal: 11 })).toBe('Killed by SIGSEGV');
    expect(describeExit({ ...ok, exitCode: 3 })).toBe('Exit code 3');
  });
});

describe('language runners', () => {
  const limitsFor = (id: LanguageId) => effectiveLimits(id, { time_limit_ms: 1000, memory_limit_mb: 256 });
  it.each(LANGUAGE_IDS)('%s uses absolute commands, since there is no shell to search PATH', (id) => {
    expect(RUNNERS[id].compile.argv[0]).toMatch(/^\//);
    expect(RUNNERS[id].run.argv(limitsFor(id))[0]).toMatch(/^\//);
  });
  it('gives Java the whole problem limit as heap, and Node a cap that thrashes only past the limit', () => {
    expect(RUNNERS.java.run.argv(limitsFor('java'))).toContain('-Xmx256m');
    expect(RUNNERS.typescript.run.argv(limitsFor('typescript'))).toContain('--max-old-space-size=320');
  });
});

describe('artifact cache', () => {
  let dir: string;
  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'cache-'));
  });
  afterEach(() => rm(dir, { recursive: true, force: true }));
  const key = (source: string, language = 'cpp') =>
    ArtifactCache.key({ language, argv: ['g++'], imageId: 'sha256:1', source });

  it('depends on every input', () => {
    const base = { language: 'cpp', argv: ['a', 'b'], imageId: 'i', source: 's' };
    const keys = [
      base,
      { ...base, language: 'rust' },
      { ...base, argv: ['a b'] },
      { ...base, imageId: 'j' },
      { ...base, source: 't' },
    ].map((k) => ArtifactCache.key(k));
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('stores, finds and survives a restart', async () => {
    const cache = new ArtifactCache(dir, 1000);
    expect(await cache.get(key('a'))).toBeNull();
    await cache.set(key('a'), Buffer.from('program'));
    expect((await cache.get(key('a')))?.toString()).toBe('program');
    expect((await new ArtifactCache(dir, 1000).get(key('a')))?.toString()).toBe('program');
    expect(await readdir(dir)).toEqual([key('a')]);
  });

  it('evicts the least recently used entry when full', async () => {
    const cache = new ArtifactCache(dir, 250);
    const block = Buffer.alloc(100);
    await cache.set(key('a'), block);
    await cache.set(key('b'), block);
    await cache.get(key('a'));
    await cache.set(key('c'), block);
    expect(await cache.get(key('b'))).toBeNull();
    expect(await cache.get(key('a'))).not.toBeNull();
    expect(await cache.get(key('c'))).not.toBeNull();
    await cache.set(key('huge'), Buffer.alloc(251));
    expect(await cache.get(key('huge'))).toBeNull();
  });

  it('orders existing files by age and sweeps old temporary files', async () => {
    const old = new Date(Date.now() - 7_200_000);
    await writeFile(join(dir, key('old')), Buffer.alloc(100));
    await utimes(join(dir, key('old')), old, old);
    await writeFile(join(dir, key('new')), Buffer.alloc(100));
    await writeFile(join(dir, 'x.tmp'), 'partial');
    await utimes(join(dir, 'x.tmp'), old, old);
    const cache = new ArtifactCache(dir, 250);
    await cache.set(key('extra'), Buffer.alloc(100));
    expect((await readdir(dir)).sort()).toEqual([key('new'), key('extra')].sort());
  });
});

describe('throttle', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  it('delivers the first at once, then the newest per interval, and never loses the last', () => {
    const seen: number[] = [];
    const t = throttle<number>(50, (n) => seen.push(n));
    t.push(1);
    t.push(2);
    t.push(3);
    expect(seen).toEqual([1]);
    vi.advanceTimersByTime(50);
    expect(seen).toEqual([1, 3]);
    t.push(4);
    t.flush();
    t.flush();
    vi.advanceTimersByTime(200);
    expect(seen).toEqual([1, 3, 4]);
  });
});
