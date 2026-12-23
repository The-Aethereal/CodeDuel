import { describe, expect, it } from 'vitest';
import { displayKeys, matchChord, matchShortcut, SHORTCUTS, type KeyLike } from './shortcuts';

const press = (key: string, mods: Partial<KeyLike> = {}): KeyLike => ({
  key,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  ...mods,
});

describe('matchChord', () => {
  it('maps mod to the platform key', () => {
    expect(matchChord('mod+k', press('k', { ctrlKey: true }), false)).toBe(true);
    expect(matchChord('mod+k', press('k', { metaKey: true }), true)).toBe(true);
    expect(matchChord('mod+k', press('k', { ctrlKey: true }), true)).toBe(false);
    expect(matchChord('mod+k', press('k'), false)).toBe(false);
  });
  it('accepts symbols however the layout produces them', () => {
    expect(matchChord('?', press('?', { shiftKey: true }), false)).toBe(true);
    expect(matchChord('/', press('/'), false)).toBe(true);
  });
  it('does not fire on extra modifiers', () => {
    expect(matchChord('t', press('T', { shiftKey: true }), false)).toBe(false);
    expect(matchChord('t', press('t', { ctrlKey: true }), false)).toBe(false);
  });
  it('uses the physical digit with Option on a Mac', () => {
    expect(matchChord('alt+1', press('\u00a1', { altKey: true, code: 'Digit1' }), true)).toBe(true);
  });
});

describe('matchShortcut', () => {
  const active = ['goProblems', 'goDuels', 'listNext'] as const;
  it('walks a sequence', () => {
    const first = matchShortcut(active, [], press('g'), false);
    expect(first).toMatchObject({ status: 'partial', pending: ['g'] });
    expect(matchShortcut(active, first.pending, press('d'), false)).toMatchObject({ status: 'match', id: 'goDuels' });
  });
  it('restarts when a sequence is broken by another shortcut', () => {
    expect(matchShortcut(active, ['g'], press('j'), false)).toMatchObject({ status: 'match', id: 'listNext' });
    expect(matchShortcut(active, ['g'], press('x'), false)).toMatchObject({ status: 'none', pending: [] });
  });
});

it('declares every binding once', () => {
  const keys = Object.values(SHORTCUTS).map((s) => s.keys);
  expect(new Set(keys).size).toBe(keys.length);
});

it('renders keys per platform', () => {
  expect(displayKeys('mod+enter', true)).toEqual([['\u2318', '\u21b5']]);
  expect(displayKeys('g p', false)).toEqual([['G'], ['P']]);
});
