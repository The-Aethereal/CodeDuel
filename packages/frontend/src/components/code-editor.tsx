'use client';

import MonacoEditor, { loader, type BeforeMount, type Monaco, type OnMount } from '@monaco-editor/react';
import { LANGUAGES, type LanguageId } from '@codeduel/shared';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { usePreferences, useTheme } from '@/lib/preferences';
import { cn } from '@/lib/cn';
import { Button } from './ui/button';

loader.config({ paths: { vs: '/monaco/vs' } });

/** Fetches Monaco ahead of time, so the editor is there the moment a countdown ends. */
export const preloadEditor = () => void loader.init().catch(() => {});

export type EditorInstance = Parameters<OnMount>[0];

const pen = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d', { willReadFrequently: true });
/** Monaco takes six-digit hex only and shows anything else as red, while a theme may use any CSS colour. */
function toHex(color: string): string {
  if (/^#[0-9a-f]{6}$/i.test(color) || !pen) return color;
  pen.clearRect(0, 0, 1, 1);
  pen.fillStyle = color;
  pen.fillRect(0, 0, 1, 1);
  return `#${[...pen.getImageData(0, 0, 1, 1).data].map((n) => n.toString(16).padStart(2, '0')).join('')}`;
}

/** Built from the page's own tokens, so the editor can never drift from the rest of the theme. */
function defineTheme(monaco: Monaco) {
  const css = getComputedStyle(document.documentElement);
  const raw = (name: string) => css.getPropertyValue(`--${name}`).trim();
  const v = (name: string) => toHex(raw(name));
  const ink = (token: string, name: string) => ({ token, foreground: v(name).slice(1) });
  monaco.editor.defineTheme('codeduel', {
    base: raw('scheme') === 'light' ? 'vs' : 'vs-dark',
    inherit: true,
    rules: [
      ink('', 'fg'), ink('comment', 'c-com'), ink('keyword', 'c-key'), ink('string', 'c-str'), ink('number', 'c-num'),
      ink('type', 'c-type'), ink('annotation', 'c-type'), ink('delimiter', 'muted'),
    ],
    colors: {
      // The pane behind the editor paints the ground, so a theme can light it on focus.
      'editor.background': '#00000000',
      'editorGutter.background': '#00000000',
      'editor.foreground': v('fg'),
      'editorLineNumber.foreground': v('faint'),
      'editorLineNumber.activeForeground': v('fg'),
      'editorCursor.foreground': v('you-ink'),
      'editor.lineHighlightBackground': v('hover'),
      'editor.lineHighlightBorder': '#00000000',
      'editor.selectionBackground': `${v('you')}40`,
      'editor.inactiveSelectionBackground': `${v('you')}22`,
      'editorIndentGuide.background1': v('line'),
      'editorIndentGuide.activeBackground1': v('line-strong'),
      'editorWidget.background': v('raised'),
      'editorWidget.border': v('line-strong'),
      'editorSuggestWidget.selectedBackground': v('hover'),
      // Brackets keep the text colour: a rainbow would compete with the verdicts.
      ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [`editorBracketHighlight.foreground${n}`, v('fg')])),
      'editorBracketHighlight.unexpectedBracket.foreground': v('fg'),
      'editorBracketMatch.background': '#00000000',
      'editorBracketMatch.border': v('control'),
      'scrollbarSlider.background': `${v('control')}55`,
      'scrollbarSlider.hoverBackground': `${v('control')}88`,
      focusBorder: v('focus'),
    },
  });
}

let configured = false;
const beforeMount: BeforeMount = (monaco) => {
  defineTheme(monaco);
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
    <div role="status" aria-label="Loading the editor" className="flex size-full flex-col gap-2.5 px-4 py-4">
      {[38, 24, 0, 46, 62, 55, 30, 18].map((w, i) => (
        <div key={i} className="skeleton h-3" style={{ width: `${w}%`, visibility: w ? 'visible' : 'hidden' }} />
      ))}
    </div>
  );
}

/**
 * Keeps the editor and the `value` of its parent together, with the editor in the lead. On a slow computer React may
 * render a text several keys after it was typed, and writing that back would delete those keys. So every text the
 * editor hands out has a number, and a number is rendered together with the text it belongs to: what then differs
 * comes from outside, a reset for example, and only that is written. `onChange` has to set the state right away.
 */
function useText(value: string, onChange: ((v: string) => void) | undefined) {
  const [rendered, setRendered] = useState(0);
  const editor = useRef<EditorInstance | null>(null);
  const handOut = useRef(onChange);
  const texts = useRef(new Map<number, string>());
  const count = useRef(0);
  const writing = useRef(false);
  const last = useRef({ value, rendered });

  const write = useCallback((text: string) => {
    const e = editor.current;
    if (!e || e.getValue() === text) return;
    writing.current = true;
    // An editor that is read-only refuses edits, and has nothing to undo.
    if (e.getRawOptions().readOnly) e.setValue(text);
    else {
      e.pushUndoStop();
      e.executeEdits('', [{ range: e.getModel()!.getFullModelRange(), text, forceMoveMarkers: true }]);
      e.pushUndoStop();
    }
    writing.current = false;
  }, []);

  // Before the next key can arrive, or that key would be written over.
  useLayoutEffect(() => {
    handOut.current = onChange;
    const before = last.current;
    if (value === before.value && rendered === before.rendered) return;
    last.current = { value, rendered };
    const own = rendered !== before.rendered && texts.current.get(rendered) === value;
    for (const n of texts.current.keys()) if (n <= rendered) texts.current.delete(n);
    if (!own) write(value);
  });

  return useCallback(
    (e: EditorInstance) => {
      editor.current = e;
      write(last.current.value); // it may have changed while the editor was loading
      e.onDidChangeModelContent(() => {
        if (writing.current) return;
        const text = e.getValue();
        texts.current.set(++count.current, text);
        setRendered(count.current);
        handOut.current?.(text);
      });
    },
    [write],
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
  const { theme } = useTheme();
  const [monaco, setMonaco] = useState<Monaco | null>(null);
  const [failed, setFailed] = useState(false);
  const connect = useText(value, onChange);
  const paste = useRef(onPasteChars);
  useEffect(() => {
    paste.current = onPasteChars;
  });
  useEffect(() => {
    if (!monaco) return;
    defineTheme(monaco);
    monaco.editor.setTheme('codeduel');
    // Column widths are cached per typeface, and the new one may still be on its way.
    let live = true;
    const family = getComputedStyle(document.documentElement).getPropertyValue('--font-code');
    void document.fonts.load(`14px ${family}`).finally(() => live && monaco.editor.remeasureFonts());
    return () => {
      live = false;
    };
  }, [monaco, theme]);
  useEffect(() => {
    if (monaco) return;
    const t = setTimeout(() => setFailed(true), 20_000);
    return () => clearTimeout(t);
  }, [monaco]);

  const onMount: OnMount = (editor, m) => {
    setMonaco(m);
    connect(editor);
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
        defaultValue={value}
        language={language === 'plaintext' || language === 'markdown' ? language : LANGUAGES[language].monaco}
        theme="codeduel"
        beforeMount={beforeMount}
        onMount={onMount}
        loading={<EditorSkeleton />}
        options={{
          readOnly,
          ariaLabel: label,
          fontFamily: 'var(--font-code)',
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
