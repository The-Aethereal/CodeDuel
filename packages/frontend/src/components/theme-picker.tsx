'use client';

import { useId } from 'react';
import { setTheme, useTheme } from '@/lib/preferences';
import { SYSTEM_THEMES, THEME_IDS, THEMES, type ThemeChoice, type ThemeId } from '@/lib/themes';

/**
 * A small working composition in the theme itself: its lettering, a bout on its strip with two shared
 * tests, its button. It has classes of its own because the page's theme styles .btn and .piste too.
 */
function Face({ id }: { id: ThemeId }) {
  const t = THEMES[id];
  return (
    <span data-theme={id} className="theme-face">
      <span className="theme-name">{t.name}</span>
      <span aria-hidden className="theme-screen">
        <span className="theme-row">
          <span>{[...'08'].map((c, i) => <b key={i}>{c}</b>)}</span>
          <span>{[...'06'].map((c, i) => <b key={i}>{c}</b>)}</span>
        </span>
        <span className="theme-strip">
          {Array.from({ length: 12 }, (_, i) => (
            <i key={i} data-l={i < 8 || undefined} data-r={i > 5 || undefined} />
          ))}
        </span>
      </span>
      <span className="theme-foot">
        <span>{t.line}</span>
        <span aria-hidden className="theme-key">
          Submit
        </span>
      </span>
    </span>
  );
}

/** Radio buttons underneath, so arrow keys move and preview at once, and nothing on the page is lost. */
export function ThemePicker() {
  const { choice, theme } = useTheme();
  const name = useId();
  const radio = (value: ThemeChoice) => <input type="radio" data-start={choice === value || undefined} name={name} value={value} checked={choice === value} onChange={() => setTheme(value)} />;
  return (
    <fieldset className="theme-picker">
      <legend className="sr-only">Theme</legend>
      <div className="theme-grid">
        {THEME_IDS.map((id) => (
          <label key={id} className="theme-card" data-showing={theme === id || undefined}>
            {radio(id)}
            <Face id={id} />
          </label>
        ))}
      </div>
      <label className="theme-system">
        {radio('system')}
        <span>
          <span className="switch-label">Match my system</span>
          <span className="hint">
            {THEMES[SYSTEM_THEMES.light].name} when it is light, {THEMES[SYSTEM_THEMES.dark].name} when it is dark.
          </span>
        </span>
      </label>
    </fieldset>
  );
}
