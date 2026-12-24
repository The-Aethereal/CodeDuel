import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { THEME_KEY, THEME_SCRIPT } from './theme-script';
import { parseThemeChoice, resolveTheme, THEME_IDS, THEMES } from './themes';

const styles = join(import.meta.dirname, '../styles');
const css = (id: string) => readFileSync(join(styles, `themes/${id}.css`), 'utf8');
/** Every top-level token block of a theme, later ones winning as they do in the browser. */
const tokens = (id: string) => {
  const out: Record<string, string> = {};
  for (const [, body] of css(id).matchAll(new RegExp(`(?:^|\\n)\\[data-theme='${id}'\\] \\{([^}]*)\\}`, 'g'))) {
    for (const [, k, v] of body!.matchAll(/(--[\w-]+):\s*([^;]+);/g)) out[k!] = v!.trim();
  }
  return out;
};
const REQUIRED = ['scheme', 'bg', 'panel', 'raised', 'well', 'hover', 'line', 'line-strong', 'control', 'fg', 'muted', 'faint', 'you', 'you-ink', 'you-wash', 'on-you', 'opp', 'opp-ink', 'pass', 'pass-wash', 'fail', 'on-fail', 'slow', 'cell', 'focus', 'font-display', 'font-ui', 'font-data', 'font-code', 'c-com', 'c-key', 'c-type', 'c-str', 'c-num', 'c-fn'];

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

/** Runs the inline script against a minimal page and reports what it decided. */
function boot(stored: string | null, light = false) {
  const added: Record<string, string>[] = [];
  const root = { dataset: {} as Record<string, string> };
  runInNewContext(THEME_SCRIPT, {
    localStorage: { getItem: (k: string) => (k === THEME_KEY ? stored : null) },
    matchMedia: () => ({ matches: light }),
    document: { documentElement: root, createElement: () => ({}), head: { appendChild: (e: Record<string, string>) => added.push(e) } },
  });
  return { theme: root.dataset.theme, added };
}

describe.each(THEME_IDS)('%s', (id) => {
  const t = tokens(id);
  it('sets every colour and font role', () => {
    expect(REQUIRED.filter((k) => !t[`--${k}`])).toEqual([]);
  });
  it('matches its declared mode and is imported', () => {
    expect(t['--scheme']).toBe(THEMES[id].mode);
    expect(readFileSync(join(styles, '../app/globals.css'), 'utf8')).toContain(`themes/${id}.css`);
  });
  it('keeps text readable on every surface', () => {
    const weak: string[] = [];
    for (const surface of ['--bg', '--panel', '--raised']) {
      for (const ink of ['--fg', '--muted', '--faint', '--you-ink', '--opp-ink', '--pass', '--fail', '--slow']) {
        const ratio = contrast(t[ink]!, t[surface]!);
        if (ratio < 4.5) weak.push(`${ink} on ${surface}: ${ratio.toFixed(2)}`);
      }
    }
    for (const [ink, on] of [['--on-you', '--you'], ['--on-fail', '--fail']] as const) {
      if (contrast(t[ink]!, t[on]!) < 4.5) weak.push(`${ink} on ${on}`);
    }
    expect(weak).toEqual([]);
  });
});

describe('choosing a theme', () => {
  it('keeps settings saved before there were six themes', () => {
    expect(parseThemeChoice('dark')).toBe('apparatus');
    expect(parseThemeChoice('light')).toBe('enamel');
    expect(parseThemeChoice('system')).toBe('system');
  });
  it('falls back when the stored value means nothing', () => {
    for (const v of [null, '', 'neon', 'constructor', '__proto__']) expect(parseThemeChoice(v)).toBe('apparatus');
  });
  it.each([null, 'dark', 'light', 'system', 'neon', 'constructor', ...THEME_IDS])('the inline script agrees with the app for %s', (stored) => {
    for (const light of [false, true]) expect(boot(stored, light).theme).toBe(resolveTheme(parseThemeChoice(stored), light));
  });
  it('preloads typefaces that exist', () => {
    for (const id of THEME_IDS) {
      for (const link of boot(id).added.filter((e) => e.rel === 'preload')) expect(() => readFileSync(join(styles, '../../public', link.href!))).not.toThrow();
    }
  });
});
