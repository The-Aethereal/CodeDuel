import { describe, expect, it } from 'vitest';
import { ReadCache } from '../../src/lib/readCache';

const TTL = 1_000;
function setup(max?: number) {
  let time = 0;
  const cache = new ReadCache(max, () => time);
  let loads = 0;
  const waiting: ((v?: Error) => void)[] = [];
  /** Answers with the number of the load, once `finish` lets it. */
  const load = () => { const n = ++loads; return new Promise<number>((ok, fail) => waiting.push((err) => (err ? fail(err) : ok(n)))); };
  const quick = async () => ++loads;
  return { cache, load, quick, finish: (err?: Error) => waiting.shift()!(err), pass: (ms: number) => { time += ms; }, loads: () => loads };
}

describe('read cache', () => {
  it('asks once however many are waiting', async () => {
    const t = setup();
    const all = Array.from({ length: 50 }, () => t.cache.get('k', TTL, t.load));
    t.finish();
    expect(new Set(await Promise.all(all))).toEqual(new Set([1]));
    expect(t.loads()).toBe(1);
  });
  it('serves the old value while one caller renews it', async () => {
    const t = setup();
    expect(await t.cache.get('k', TTL, t.quick)).toBe(1);
    t.pass(TTL);
    expect(await Promise.all(Array.from({ length: 50 }, () => t.cache.get('k', TTL, t.load)))).toEqual(Array(50).fill(1));
    expect(t.loads()).toBe(2);
    t.finish();
    await Promise.resolve();
    expect(await t.cache.get('k', TTL, t.quick)).toBe(2);
  });
  it('never serves anything older than twice its lifetime', async () => {
    const t = setup();
    await t.cache.get('k', TTL, t.quick);
    t.pass(2 * TTL);
    expect(await t.cache.get('k', TTL, t.quick)).toBe(2);
  });
  it('forgets on request, even while a load is running', async () => {
    const t = setup();
    const before = t.cache.get('user:ada', TTL, t.load);
    t.cache.drop('user:');
    expect(await t.cache.get('user:ada', TTL, t.quick)).toBe(2);
    t.finish(); // the load from before the change must not overwrite what came after it
    expect(await before).toBe(1);
    expect(await t.cache.get('user:ada', TTL, t.quick)).toBe(2);
  });
  it('does not keep errors, and survives one while renewing', async () => {
    const t = setup();
    const failing = t.cache.get('k', TTL, t.load);
    t.finish(new Error('database away'));
    await expect(failing).rejects.toThrow('database away');
    expect(await t.cache.get('k', TTL, t.quick)).toBe(2);
    t.pass(TTL);
    expect(await t.cache.get('k', TTL, t.load)).toBe(2);
    t.finish(new Error('database away'));
    await Promise.resolve();
    expect(await t.cache.get('k', TTL, t.quick)).toBe(2);
    expect(t.loads()).toBe(4);
  });
  it('does not hold on to what nobody can be served any more', async () => {
    const t = setup();
    for (const key of ['a', 'b', 'c']) await t.cache.get(key, TTL, t.quick);
    expect(t.cache.size).toBe(3);
    t.pass(2 * TTL);
    await t.cache.get('d', TTL, t.quick);
    expect(t.cache.size).toBe(1);
  });
  it('stays small, dropping what was used longest ago', async () => {
    const t = setup(2);
    for (const key of ['a', 'b', 'a', 'c']) await t.cache.get(key, TTL, t.quick);
    expect(t.loads()).toBe(3);
    await t.cache.get('a', TTL, t.quick);
    expect(t.loads()).toBe(3);
    await t.cache.get('b', TTL, t.quick);
    expect(t.loads()).toBe(4);
  });
});
