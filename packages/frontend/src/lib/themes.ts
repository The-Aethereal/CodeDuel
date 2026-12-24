/**
 * The one list of themes. To add one: a file in `styles/themes`, an import in `globals.css`, a line here.
 * The colours and type live in the stylesheet; this holds only what the browser needs before or outside CSS.
 */
export const THEMES = {
  apparatus: { name: 'Apparatus', mode: 'dark', line: 'Graphite and lime, drawn like an instrument', chrome: '#08090a', icons: 'regular', fonts: ['archivo', 'martian-mono'] },
  enamel: { name: 'Enamel', mode: 'light', line: 'Pale body, lit windows, keys that travel', chrome: '#e3e5df', icons: 'bold', fonts: ['instrument-sans', 'dm-mono-400'] },
  treatise: { name: 'Treatise', mode: 'light', line: 'Ink on paper, after the old fencing manuals', chrome: '#f3eee2', icons: 'light', fonts: ['newsreader', 'newsreader-italic'] },
  overprint: { name: 'Overprint', mode: 'light', line: 'Two inks that make a third where they meet', chrome: '#f7f5ef', icons: 'fill', fonts: ['bricolage', 'schibsted'] },
  grandstand: { name: 'Grandstand', mode: 'dark', line: 'A painted scoreboard with number plates', chrome: '#0a2c21', icons: 'bold', fonts: ['barlow-condensed-700', 'barlow-400'] },
  undertone: { name: 'Undertone', mode: 'dark', line: 'Warm and quiet, for long sessions', chrome: '#1b1412', icons: 'regular', fonts: ['hanken', 'geist-mono'] },
} as const satisfies Record<string, { name: string; mode: 'dark' | 'light'; line: string; chrome: string; icons: 'light' | 'regular' | 'bold' | 'fill'; fonts: readonly string[] }>;

export type ThemeId = keyof typeof THEMES;
export type ThemeChoice = ThemeId | 'system';
export const THEME_IDS = Object.keys(THEMES) as ThemeId[];
export const DEFAULT_THEME: ThemeId = 'apparatus';
/** What "match my system" means. */
export const SYSTEM_THEMES = { dark: 'apparatus', light: 'enamel' } as const satisfies Record<'dark' | 'light', ThemeId>;

/** Reads a stored choice. Before there were six themes the setting held `dark`, `light` or `system`. */
export function parseThemeChoice(stored: string | null | undefined): ThemeChoice {
  if (stored === 'dark' || stored === 'light') return SYSTEM_THEMES[stored];
  if (stored === 'system') return 'system';
  return stored && Object.hasOwn(THEMES, stored) ? (stored as ThemeId) : DEFAULT_THEME;
}
export const resolveTheme = (choice: ThemeChoice, systemIsLight: boolean): ThemeId =>
  choice === 'system' ? SYSTEM_THEMES[systemIsLight ? 'light' : 'dark'] : choice;
