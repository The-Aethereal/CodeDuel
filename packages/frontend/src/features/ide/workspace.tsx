'use client';

import { ArrowCounterClockwise, GearSix, PaperPlaneTilt, Play } from '@phosphor-icons/react';
import { effectiveLimits, LANGUAGE_LIST, type LanguageId, type ProblemDetail } from '@codeduel/shared';
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels';
import { CodeEditor, type EditorInstance } from '@/components/code-editor';
import { Button, ButtonLink, IconButton } from '@/components/ui/button';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { Select, Textarea } from '@/components/ui/field';
import { EmptyState } from '@/components/ui/states';
import { TabList, TabPanel } from '@/components/ui/tabs';
import { toast } from '@/components/ui/toast';
import { cn } from '@/lib/cn';
import { setPreferences, usePreferences } from '@/lib/preferences';
import { useRun, useSubmit } from '@/lib/use-judge';
import { useMedia } from '@/lib/use-media';
import { useSession } from '@/lib/use-session';
import { useShortcut } from '@/lib/use-shortcut';
import { EditorSettings } from './editor-settings';
import { EditorialTab } from './editorial-tab';
import { RunPanel, SubmissionPanel } from './run-panel';
import { Statement } from './statement';
import { StressPanel } from './stress-panel';
import { SubmissionsTab } from './submissions-tab';
import { useDrafts } from './use-drafts';

type LeftTab = 'problem' | 'editorial' | 'submissions';
type ResultTab = 'samples' | 'custom' | 'stress' | 'submission';
type MobilePane = 'problem' | 'code' | 'results';

export interface DuelHooks {
  code: string;
  /** False once the duel is over: the code stays readable but can no longer be sent. */
  running: boolean;
  onSource: (language: LanguageId, source: string) => void;
  onPaste: (chars: number) => void;
}

const Handle = ({ vertical = false }: { vertical?: boolean }) => (
  <PanelResizeHandle
    className={cn(
      'relative bg-line transition-colors data-[resize-handle-state=drag]:bg-you-mark data-[resize-handle-state=hover]:bg-control',
      vertical ? 'h-px after:absolute after:inset-x-0 after:-top-1 after:h-2' : 'w-px after:absolute after:inset-y-0 after:-left-1 after:w-2',
    )}
  />
);

export function Workspace({ problem, duel, header }: { problem: ProblemDetail; duel?: DuelHooks; header?: ReactNode }) {
  const base = useId();
  const prefs = usePreferences();
  const { status } = useSession();
  const signedIn = status === 'authenticated';
  const language = prefs.language;
  const scope = duel ? `duel:${duel.code}` : problem.slug;
  const { code, setCode, restore, reset, isTemplate } = useDrafts(scope, language);
  const limits = effectiveLimits(language, problem);

  const samples = useRun();
  const custom = useRun();
  const submit = useSubmit();
  const [left, setLeft] = useState<LeftTab>('problem');
  const [tab, setTab] = useState<ResultTab>('samples');
  const [pane, setPane] = useState<MobilePane>('problem');
  const [input, setInput] = useState(problem.samples[0]?.input ?? '');
  const [confirmReset, setConfirmReset] = useState(false);
  const [settings, setSettings] = useState(false);
  const editor = useRef<EditorInstance | null>(null);
  const results = useRef<HTMLDivElement>(null);
  const statement = useRef<HTMLDivElement>(null);
  const wide = useMedia('(min-width: 860px)', true);

  const onSource = duel?.onSource;
  useEffect(() => onSource?.(language, code), [onSource, language, code]);

  const locked = duel ? !duel.running : false;
  const guard = (action: () => void) => () => {
    if (!signedIn) {
      toast.info('Sign in to run code', 'Your draft stays in this browser while you do.');
      return;
    }
    if (code.trim() === '') {
      toast.info('The editor is empty', 'Write something first.');
      return;
    }
    action();
  };
  const runSamples = guard(() => {
    if (samples.isActive) return;
    setTab('samples');
    setPane('results');
    samples.start({ mode: 'samples', problem_id: problem.id, language, source: code });
  });
  const runCustom = guard(() => {
    if (!custom.isActive) custom.start({ mode: 'custom', problem_id: problem.id, language, source: code, inputs: [input] });
  });
  const send = guard(() => {
    if (submit.isActive || locked) return;
    setTab('submission');
    setPane('results');
    submit.start({ problem_id: problem.id, language, source_code: code, ...(duel ? { duel_code: duel.code } : {}) });
  });
  useShortcut('run', () => (tab === 'custom' && input ? runCustom() : runSamples()));
  useShortcut('submit', send);
  const focusPane = (p: MobilePane) => {
    setPane(p);
    requestAnimationFrame(() => ({ problem: statement, code: editor, results })[p].current?.focus());
  };
  useShortcut('paneProblem', () => focusPane('problem'));
  useShortcut('paneCode', () => focusPane('code'));
  useShortcut('paneResults', () => focusPane('results'));

  const useInput = useCallback((text: string) => {
    setInput(text);
    setTab('custom');
    toast.success('Copied to custom input');
  }, []);
  const onRestore = useCallback(
    (lang: LanguageId, source: string) => {
      restore(lang, source);
      setPreferences({ language: lang });
      setPane('code');
      toast.success('Code restored', 'Undo with Ctrl or Cmd and Z if you change your mind.');
    },
    [restore],
  );

  const actions = signedIn ? (
    <>
      <Button size="sm" icon={<Play size={14} />} shortcut="run" onClick={runSamples} pending={samples.isActive} disabled={problem.samples.length === 0}>
        Run
      </Button>
      <Button size="sm" variant="primary" icon={<PaperPlaneTilt size={14} />} shortcut="submit" onClick={send} pending={submit.isActive} disabled={locked}>
        Submit
      </Button>
    </>
  ) : status === 'anonymous' ? (
    <ButtonLink size="sm" variant="primary" href={`/login?next=/problems/${problem.slug}`}>
      Sign in to run and submit
    </ButtonLink>
  ) : (
    <span className="skeleton h-7 w-36" />
  );

  const leftPane = (
    <div className="flex h-full min-h-0 flex-col">
      <TabList
        label="Problem"
        idBase={`${base}l`}
        value={left}
        onChange={setLeft}
        className="shrink-0 border-b border-line px-1.5"
        tabs={[
          { id: 'problem', label: 'Problem' },
          ...(duel ? [] : [{ id: 'editorial' as const, label: 'Editorial' }]),
          { id: 'submissions', label: duel ? 'Your attempts' : 'Submissions' },
        ]}
      />
      <TabPanel idBase={`${base}l`} id={left} className="min-h-0 flex-1">
        <div ref={statement} tabIndex={-1} className="@container relative h-full overflow-y-auto focus:outline-none">
          {left === 'problem' && <Statement problem={problem} showStats={!duel} headingLevel={duel ? 'h2' : 'h1'} />}
          {left === 'editorial' && <EditorialTab problem={problem} />}
          {left === 'submissions' && <SubmissionsTab problem={problem} duelCode={duel?.code} onRestore={onRestore} />}
        </div>
      </TabPanel>
    </div>
  );

  const codePane = (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-9 shrink-0 items-center gap-1 border-b border-line px-1.5">
        <Select
          aria-label="Language"
          className="h-7 w-[124px] border-transparent bg-transparent text-xs hover:border-line-strong"
          value={language}
          onChange={(e) => setPreferences({ language: e.target.value as LanguageId })}
        >
          {LANGUAGE_LIST.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </Select>
        <span className="num hidden truncate text-2xs text-faint xl:inline">
          {LANGUAGE_LIST.find((l) => l.id === language)!.version}, {limits.timeMs / 1000} s, {limits.memoryMb} MB
        </span>
        <span className="flex-1" />
        <IconButton size="sm" label="Reset to the template" disabled={isTemplate} onClick={() => setConfirmReset(true)}>
          <ArrowCounterClockwise size={14} />
        </IconButton>
        <IconButton size="sm" label="Editor settings" onClick={() => setSettings(true)} className="mr-1">
          <GearSix size={14} />
        </IconButton>
        {actions}
      </div>
      <CodeEditor
        className="flex-1"
        label="Your solution"
        value={code}
        onChange={setCode}
        language={language}
        readOnly={locked}
        onReady={(e) => {
          editor.current = e;
        }}
        {...(duel ? { onPasteChars: duel.onPaste } : {})}
      />
    </div>
  );

  const resultPane = (
    <div className="flex h-full min-h-0 flex-col">
      <TabList
        label="Results"
        idBase={`${base}r`}
        value={tab}
        onChange={setTab}
        className="shrink-0 border-b border-line px-1.5"
        tabs={[
          { id: 'samples', label: 'Samples' },
          { id: 'custom', label: 'Custom input' },
          { id: 'stress', label: 'Stress' },
          { id: 'submission', label: 'Submission' },
        ]}
      />
      <TabPanel idBase={`${base}r`} id={tab} className="min-h-0 flex-1">
        <div ref={results} tabIndex={-1} className="@container relative h-full overflow-y-auto focus:outline-none">
          {tab === 'samples' && (
            <RunPanel
              {...samples}
              checker={problem.checker_type}
              limits={limits}
              expectedCases={problem.samples.length}
              onUseInput={useInput}
              empty={<EmptyState title="Samples have not been run">Run checks your code against the samples in the statement. It does not count as an attempt.</EmptyState>}
            />
          )}
          {tab === 'custom' && (
            <div>
              <div className="flex flex-col gap-2 p-4 pb-0">
                <label htmlFor={`${base}-stdin`} className="text-xs text-muted">
                  Standard input
                </label>
                <Textarea id={`${base}-stdin`} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} className="min-h-24 resize-y font-mono text-xs leading-5" />
                <Button size="sm" className="self-start" onClick={runCustom} pending={custom.isActive} disabled={!signedIn}>
                  Run on this input
                </Button>
              </div>
              <RunPanel {...custom} checker={problem.checker_type} limits={limits} expectedCases={1} empty={null} />
            </div>
          )}
          {tab === 'stress' &&
            (signedIn ? (
              <StressPanel scope={scope} problem={problem} language={language} code={code} onUseInput={useInput} />
            ) : (
              <EmptyState title="Sign in to use stress tests">They run on the judge, like submissions do.</EmptyState>
            ))}
          {tab === 'submission' && (
            <SubmissionPanel
              {...submit}
              checker={problem.checker_type}
              limits={limits}
              emptyText={duel ? 'The first accepted solution wins. Your opponent sees how many tests you pass, never your code.' : 'Submit judges your code on every test, hidden ones included.'}
            />
          )}
        </div>
      </TabPanel>
    </div>
  );

  return (
    <div className="flex h-[calc(100dvh-45px)] min-h-0 flex-col">
      {header}
      {wide ? (
        <PanelGroup direction="horizontal" autoSaveId="cd-ide-columns" className="min-h-0 flex-1">
          <Panel id="statement" order={1} defaultSize={42} minSize={20}>
            {leftPane}
          </Panel>
          <Handle />
          <Panel id="work" order={2} minSize={32}>
            <PanelGroup direction="vertical" autoSaveId="cd-ide-rows">
              <Panel id="code" order={1} defaultSize={62} minSize={20}>
                {codePane}
              </Panel>
              <Handle vertical />
              <Panel id="results" order={2} minSize={12}>
                {resultPane}
              </Panel>
            </PanelGroup>
          </Panel>
        </PanelGroup>
      ) : (
        <>
          <TabList
            label="Panes"
            idBase={`${base}m`}
            value={pane}
            onChange={setPane}
            className="shrink-0 border-b border-line bg-panel px-1.5"
            tabs={[
              { id: 'problem', label: 'Problem' },
              { id: 'code', label: 'Code' },
              { id: 'results', label: 'Results' },
            ]}
          />
          {/* Hidden rather than unmounted: switching tabs must not lose undo history or scroll position. */}
          {(['problem', 'code', 'results'] as const).map((p) => (
            <div key={p} role="tabpanel" id={`${base}m-panel-${p}`} aria-labelledby={`${base}m-tab-${p}`} className={cn('min-h-0 flex-1', p !== pane && 'hidden')}>
              {p === 'problem' ? leftPane : p === 'code' ? codePane : resultPane}
            </div>
          ))}
          {pane !== 'code' && <div className="flex shrink-0 justify-end gap-2 border-t border-line bg-panel px-3 py-2">{actions}</div>}
        </>
      )}
      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={() => {
          reset();
          setConfirmReset(false);
        }}
        title="Reset to the template?"
        body="This replaces your code in this language. You can undo it in the editor until you leave the page."
        confirm="Reset"
        danger
      />
      <Dialog open={settings} onClose={() => setSettings(false)} title="Editor settings">
        <EditorSettings />
      </Dialog>
    </div>
  );
}
