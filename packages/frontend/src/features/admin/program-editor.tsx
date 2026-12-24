'use client';

import { LANGUAGE_LIST, type LanguageId } from '@codeduel/shared';
import { CodeEditor } from '@/components/code-editor';
import { Select } from '@/components/ui/field';
import { cn } from '@/lib/cn';

export function ProgramEditor({ label, hint, language, source, onChange, className }: {
  label: string;
  hint: string;
  language: LanguageId | null;
  source: string | null;
  onChange: (language: LanguageId, source: string) => void;
  className?: string;
}) {
  const lang = language ?? 'python';
  return (
    <section aria-label={label} className="min-w-0">
      <div className="program-head">
        <div>
          <h2 className="h3">{label}</h2>
          <p className="desk-sub">{hint}</p>
        </div>
        <Select aria-label={`${label} language`} value={lang} onChange={(e) => onChange(e.target.value as LanguageId, source ?? '')}>
          {LANGUAGE_LIST.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </Select>
      </div>
      <div className={cn('desk-code', className)}>
        <CodeEditor className="h-full" compact label={`${label} source`} language={lang} value={source ?? ''} onChange={(v) => onChange(lang, v)} />
      </div>
    </section>
  );
}
