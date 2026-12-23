'use client';

import MonacoEditor, { loader, type BeforeMount, type Monaco, type OnMount } from '@monaco-editor/react';
import { LANGUAGES, type LanguageId } from '@codeduel/shared';
import { useEffect, useRef, useState } from 'react';
import { usePreferences, useTheme } from '@/lib/preferences';
import { cn } from '@/lib/cn';
import { Button } from './ui/button';

loader.config({ paths: { vs: '/monaco/vs' } });

/** Fetches Monaco ahead of time, so the editor is there the moment a countdown ends. */
export const preloadEditor = () => void loader.init().catch(() => {});

export type EditorInstance = Parameters<OnMount>[0];

/** Syntax tints are quieter than the interface colours so verdicts stay the loudest thing on screen. */
const SYNTAX = {
  dark: { keyword: '88c0ca', string: 'cbb891', number: 'b9c79f', type: 'a8bdd3', comment: '74818a', delimiter: '9da9b0' },
  light: { keyword: '0f5a68', string: '7a5417', number: '476321', type: '33536f', comment: '68757c', delimiter: '4c5960' },
};

/** Built from the page's own tokens, so the editor can never drift from the rest of the theme. */
function defineTheme(monaco: Monaco, mode: 'dark' | 'light') {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string) => css.getPropertyValue(name).trim();
  const s = SYNTAX[mode];
  monaco.editor.defineTheme('codeduel', {
    base: mode === 'dark' ? 'vs-dark' : 'vs',
    inherit: true,
    rules: [
      { token: '', foreground: v('--fg').slice(1) },
      { token: 'comment', foreground: s.comment },
      { token: 'keyword', foreground: s.keyword },
      { token: 'string', foreground: s.string },
      { token: 'number', foreground: s.number },
      { token: 'type', foreground: s.type },
      { token: 'delimiter', foreground: s.delimiter },
      { token: 'annotation', foreground: s.type },
    ],
    colors: {
      'editor.background': v('--bg'),
      'editor.foreground': v('--fg'),
      'editorLineNumber.foreground': v('--control'),
      'editorLineNumber.activeForeground': v('--fg'),
      'editorCursor.foreground': v('--you'),
      'editor.lineHighlightBackground': v('--panel'),
      'editor.lineHighlightBorder': '#00000000',
      'editor.selectionBackground': `${v('--you-mark')}44`,
      'editor.inactiveSelectionBackground': `${v('--you-mark')}22`,
      'editorIndentGuide.background1': v('--line'),
      'editorIndentGuide.activeBackground1': v('--line-strong'),
      'editorWidget.background': v('--raised'),
      'editorWidget.border': v('--line-strong'),
      'editorSuggestWidget.selectedBackground': v('--hover'),
      'editorBracketMatch.background': '#00000000',
      'editorBracketMatch.border': v('--control'),
      'scrollbarSlider.background': `${v('--control')}44`,
      'scrollbarSlider.hoverBackground': `${v('--control')}77`,
      focusBorder: v('--you-mark'),
    },
  });
}

let configured = false;
const beforeMount: BeforeMount = (monaco) => {
  defineTheme(monaco, document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
  if (configured) return;
  configured = true;
  // The browser knows nothing of Node's globals, so semantic errors would all be false alarms.
  type TsApi = Record<'typescriptDefaults' | 'javascriptDefaults', { setDiagnosticsOptions: (o: object) => void }>;
  const ts = ((monaco as unknown as { typescript?: TsApi }).typescript ?? monaco.languages.typescript) as unknown as TsApi | undefined;
  ts?.typescriptDefaults.setDiagnosticsOptions({ noSemanticValidation: true });
  ts?.javascriptDefaults.setDiagnosticsOptions({ noSemanticValidation: true });
};

function EditorSkeleton() {
  return (
    <div role="status" aria-label="Loading the editor" className="flex size-full flex-col gap-2.5 bg-bg px-4 py-4">
      {[38, 24, 0, 46, 62, 55, 30, 18].map((w, i) => (
        <div key={i} className="skeleton h-3" style={{ width: `${w}%`, visibility: w ? 'visible' : 'hidden' }} />
      ))}
    </div>
  );
}

export function CodeEditor({
  value,
  onChange,
  language,
  label,
  readOnly = false,
  compact = false,
  onReady,
  onPasteChars,
  className,
}: {
  value: string;
  onChange?: (v: string) => void;
  language: LanguageId | 'plaintext' | 'markdown';
  label: string;
  readOnly?: boolean;
  /** Smaller type and no gutter extras, for side panels and replays. */
  compact?: boolean;
  onReady?: (editor: EditorInstance) => void;
  /** Reports the size of text pasted from outside this editor. The text itself is never passed on. */
  onPasteChars?: (chars: number) => void;
  className?: string;
}) {
  const prefs = usePreferences();
  const { resolved } = useTheme();
  const [monaco, setMonaco] = useState<Monaco | null>(null);
  const [failed, setFailed] = useState(false);
  const paste = useRef(onPasteChars);
  useEffect(() => {
    paste.current = onPasteChars;
  });
  useEffect(() => {
    if (!monaco) return;
    defineTheme(monaco, resolved);
    monaco.editor.setTheme('codeduel');
  }, [monaco, resolved]);
  useEffect(() => {
    if (monaco) return;
    const t = setTimeout(() => setFailed(true), 20_000);
    return () => clearTimeout(t);
  }, [monaco]);

  const onMount: OnMount = (editor, m) => {
    setMonaco(m);
    // Moving your own code around is not a paste worth reporting, so remember what was cut or copied here.
    const own = new Set<string>();
    const node = editor.getDomNode();
    const remember = () => {
      const sel = editor.getSelection();
      const text = sel && editor.getModel()?.getValueInRange(sel);
      if (text) own.add(text.replace(/\s+/g, ''));
    };
    node?.addEventListener('copy', remember, true);
    node?.addEventListener('cut', remember, true);
    editor.onDidPaste(({ range }) => {
      const text = editor.getModel()?.getValueInRange(range) ?? '';
      if (!own.has(text.replace(/\s+/g, ''))) paste.current?.(text.length);
    });
    onReady?.(editor);
  };

  if (failed && !monaco) {
    return (
      <div role="alert" className={cn('flex flex-col items-start gap-3 p-4 text-sm', className)}>
        <p>The code editor did not load. Your draft is safe in this browser.</p>
        <Button size="sm" onClick={() => window.location.reload()}>
          Reload the page
        </Button>
      </div>
    );
  }
  return (
    <div className={cn('min-h-0 min-w-0', className)}>
      <MonacoEditor
        value={value}
        language={language === 'plaintext' || language === 'markdown' ? language : LANGUAGES[language].monaco}
        theme="codeduel"
        beforeMount={beforeMount}
        onMount={onMount}
        onChange={(v) => onChange?.(v ?? '')}
        loading={<EditorSkeleton />}
        options={{
          readOnly,
          ariaLabel: label,
          fontFamily: 'var(--font-geist-mono), ui-monospace, monospace',
          fontSize: compact ? Math.min(prefs.fontSize, 12) : prefs.fontSize,
          lineHeight: 1.55,
          tabSize: prefs.tabSize,
          wordWrap: prefs.wordWrap ? 'on' : 'off',
          lineNumbers: prefs.lineNumbers,
          lineNumbersMinChars: 3,
          minimap: { enabled: false },
          padding: { top: 10, bottom: 10 },
          scrollBeyondLastLine: false,
          automaticLayout: true,
          smoothScrolling: false,
          renderLineHighlight: readOnly ? 'none' : 'line',
          overviewRulerLanes: 0,
          hideCursorInOverviewRuler: true,
          overviewRulerBorder: false,
          folding: !compact,
          glyphMargin: false,
          fixedOverflowWidgets: true,
          stickyScroll: { enabled: false },
          scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10, useShadows: false, alwaysConsumeMouseWheel: false },
          bracketPairColorization: { enabled: false },
          occurrencesHighlight: 'off',
          domReadOnly: readOnly,
          contextmenu: !readOnly,
        }}
      />
    </div>
  );
}
