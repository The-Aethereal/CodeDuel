'use client';

import { LANGUAGE_LIST, type LanguageId } from '@codeduel/shared';
import { Field, Segmented, Select, Switch } from '@/components/ui/field';
import { setPreferences, usePreferences } from '@/lib/preferences';

export function EditorSettings() {
  const p = usePreferences();
  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Default language">
          {(a) => (
            <Select {...a} value={p.language} onChange={(e) => setPreferences({ language: e.target.value as LanguageId })}>
              {LANGUAGE_LIST.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} ({l.version})
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Font size">
          {(a) => (
            <Select {...a} className="num" value={p.fontSize} onChange={(e) => setPreferences({ fontSize: Number(e.target.value) })}>
              {[11, 12, 13, 14, 15, 16, 18, 20, 22].map((n) => (
                <option key={n} value={n}>
                  {n} px
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
      <div className="flex flex-wrap gap-5">
        <Segmented
          label="Tab size"
          value={String(p.tabSize)}
          onChange={(v) => setPreferences({ tabSize: Number(v) })}
          options={[
            { value: '2', label: '2' },
            { value: '4', label: '4' },
            { value: '8', label: '8' },
          ]}
        />
        <Segmented
          label="Line numbers"
          value={p.lineNumbers}
          onChange={(lineNumbers) => setPreferences({ lineNumbers })}
          options={[
            { value: 'on', label: 'On' },
            { value: 'relative', label: 'Relative' },
            { value: 'off', label: 'Off' },
          ]}
        />
      </div>
      <Switch label="Wrap long lines" checked={p.wordWrap} onChange={(wordWrap) => setPreferences({ wordWrap })} />
    </div>
  );
}
