'use client';

import { Check } from '@phosphor-icons/react';
import { useId } from 'react';
import { setTheme, useTheme } from '@/lib/preferences';
import { SYSTEM_THEMES, THEME_IDS, THEMES, type ThemeChoice, type ThemeId } from '@/lib/themes';

/** A small working composition in the theme itself: its type, its scores, its strip, its button. */
function Face({ id }: { id: ThemeId }) {
  const t = THEMES[id];
  return (
    <span data-theme={id} className="theme-face">
      <span className="theme-name">
        {t.name}
        <span className="theme-tick">
          <Check size={13} weight="bold" aria-hidden />
        </span>
      </span>
      <span aria-hidden className="theme-row">
        <span>06</span>
        <span>04</span>
      </span>
      <span aria-hidden className="theme-strip">
        {Array.from({ length: 12 }, (_, i) => (
          <i key={i} />
        ))}
      </span>
      <span className="theme-foot">
        <span>{t.line}</span>
        <span aria-hidden className="theme-key">
          Aa
        </span>
      </span>
    </span>
  );
}

/** Radio buttons underneath, so arrow keys move and preview at once, and nothing on the page is lost. */
export function ThemePicker() {
  const { choice, theme } = useTheme();
  const name = useId();
  const radio = (value: ThemeChoice) => <input type="radio" name={name} value={value} checked={choice === value} onChange={() => setTheme(value)} />;
  return (
    <fieldset>
      <legend className="sr-only">Theme</legend>
      <div className="theme-grid">
        {THEME_IDS.map((id) => (
          <label key={id} className="theme-card">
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
            {choice === 'system' && ` Now showing ${THEMES[theme].name}.`}
          </span>
        </span>
      </label>
    </fieldset>
  );
}
