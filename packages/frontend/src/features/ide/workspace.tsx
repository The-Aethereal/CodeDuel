'use client';

import { ArrowCounterClockwise, GearSix, PaperPlaneTilt, Play } from '@phosphor-icons/react';
import { effectiveLimits, LANGUAGE_LIST, type LanguageId, type ProblemDetail } from '@codeduel/shared';
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels';
import { CodeEditor, type EditorInstance } from '@/components/code-editor';
import { Button, ButtonLink, IconButton } from '@/components/ui/button';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/field';
import { EmptyState } from '@/components/ui/states';
import { TabList, TabPanel } from '@/components/ui/tabs';
import { toast } from '@/components/ui/toast';
import { cn } from '@/lib/cn';
import { setPreferences, usePreferences } from '@/lib/preferences';
import { useRun, useSubmit } from '@/lib/use-judge';
import { useMedia } from '@/lib/use-media';
import { useSession } from '@/lib/use-session';
import { useShortcut } from '@/lib/use-shortcut';
import { NextStep } from '../start/getting-started';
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

/** Panes are separated by the theme's own gap, and the gap is the handle. Its grip appears when it can be used. */
const Handle = ({ label }: { label: string }) => <PanelResizeHandle aria-label={label} className="seam" hitAreaMargins={{ coarse: 14, fine: 6 }} />;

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
      toast.info('Running code needs an account', 'It is free, and your draft stays in this browser meanwhile.');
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
      <Button size="sm" icon={<Play size={15} aria-hidden />} shortcut="run" onClick={runSamples} pending={samples.isActive} disabled={problem.samples.length === 0}>
        Run
      </Button>
      <Button size="sm" variant="primary" icon={<PaperPlaneTilt size={15} aria-hidden />} shortcut="submit" onClick={send} pending={submit.isActive} disabled={locked}>
        Submit
      </Button>
    </>
  ) : status === 'anonymous' ? (
    <ButtonLink size="sm" variant="primary" href={`/signup?next=/problems/${problem.slug}`}>
      Create an account to run it
    </ButtonLink>
  ) : (
    <span className="skeleton h-[30px] w-40" />
  );

  const leftPane = (
    <section className="pane pane-problem" aria-label="Problem">
      <div className="pane-bar">
        <TabList
          label="Problem"
          idBase={`${base}l`}
          value={left}
          onChange={setLeft}
          tabs={[
            { id: 'problem', label: 'Statement' },
            ...(duel ? [] : [{ id: 'editorial' as const, label: 'Editorial' }]),
            { id: 'submissions', label: duel ? 'Your attempts' : 'Submissions' },
          ]}
        />
      </div>
      <TabPanel idBase={`${base}l`} id={left} className="flex min-h-0 flex-1 flex-col">
        <div ref={statement} tabIndex={-1} className="pane-body">
          {left === 'problem' && <Statement problem={problem} showStats={!duel} headingLevel={duel ? 'h2' : 'h1'} />}
          {left === 'editorial' && <EditorialTab problem={problem} />}
          {left === 'submissions' && <SubmissionsTab problem={problem} duelCode={duel?.code} onRestore={onRestore} />}
        </div>
      </TabPanel>
    </section>
  );

  const codePane = (
    <section className="pane pane-code" aria-label="Code">
      <div className="pane-bar">
        <select aria-label="Language" className="lang" value={language} onChange={(e) => setPreferences({ language: e.target.value as LanguageId })}>
          {LANGUAGE_LIST.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
        <span className="limits num muted">
          {LANGUAGE_LIST.find((l) => l.id === language)!.version}, {limits.timeMs / 1000} s, {limits.memoryMb} MB
        </span>
        <span className="spring" />
        <IconButton size="sm" label="Reset to the template" disabled={isTemplate} onClick={() => setConfirmReset(true)}>
          <ArrowCounterClockwise size={16} aria-hidden />
        </IconButton>
        <IconButton size="sm" label="Editor settings" onClick={() => setSettings(true)}>
          <GearSix size={16} aria-hidden />
        </IconButton>
        {wide && <span className="bar-actions">{actions}</span>}
      </div>
      <CodeEditor
        className="code-ground"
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
    </section>
  );

  const resultPane = (
    <section className="pane pane-results" aria-label="Results">
      <div className="pane-bar">
        <TabList
          label="Results"
          idBase={`${base}r`}
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'samples', label: 'Samples' },
            { id: 'custom', label: 'Custom input' },
            { id: 'stress', label: 'Stress' },
            { id: 'submission', label: 'Submission' },
          ]}
        />
      </div>
      <TabPanel idBase={`${base}r`} id={tab} className="flex min-h-0 flex-1 flex-col">
        <div ref={results} tabIndex={-1} className="pane-body">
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
            <>
              <div className="results">
                <div className="field">
                  <label htmlFor={`${base}-stdin`} className="label">
                    Standard input
                  </label>
                  <Textarea id={`${base}-stdin`} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} className="resize-y font-mono text-sm" />
                </div>
                <Button className="justify-self-start" onClick={runCustom} pending={custom.isActive} disabled={!signedIn}>
                  Run on this input
                </Button>
              </div>
              <RunPanel {...custom} checker={problem.checker_type} limits={limits} expectedCases={1} empty={null} />
            </>
          )}
          {tab === 'stress' &&
            (signedIn ? (
              <StressPanel scope={scope} problem={problem} language={language} code={code} onUseInput={useInput} />
            ) : (
              <div className="results">
                <EmptyState title="Stress tests need an account">They run on the judge, like submissions do.</EmptyState>
              </div>
            ))}
          {tab === 'submission' && (
            <>
              <SubmissionPanel
                {...submit}
                checker={problem.checker_type}
                limits={limits}
                emptyText={duel ? 'The first accepted solution wins. Your opponent sees how many tests you pass, never your code.' : 'Submit judges your code on every test, hidden ones included.'}
                onStress={duel ? undefined : () => {
                  setTab('stress');
                  results.current?.focus(); // the button that was pressed is gone
                }}
              />
              {!duel && submit.progress?.status === 'accepted' && (
                <div className="results">
                  <NextStep />
                </div>
              )}
            </>
          )}
        </div>
      </TabPanel>
    </section>
  );

  return (
    <div className="workspace">
      {header}
      {wide ? (
        <PanelGroup direction="horizontal" autoSaveId="cd-ide-columns" className="bench">
          <Panel id="statement" order={1} defaultSize={40} minSize={20}>
            {leftPane}
          </Panel>
          <Handle label="Resize the problem" />
          <Panel id="work" order={2} minSize={32}>
            <PanelGroup direction="vertical" autoSaveId="cd-ide-rows">
              <Panel id="code" order={1} defaultSize={60} minSize={20}>
                {codePane}
              </Panel>
              <Handle label="Resize the results" />
              <Panel id="results" order={2} minSize={12}>
                {resultPane}
              </Panel>
            </PanelGroup>
          </Panel>
        </PanelGroup>
      ) : (
        <>
          <div className="pane-tabs">
            <TabList
              label="Panes"
              idBase={`${base}m`}
              value={pane}
              onChange={setPane}
              tabs={[
                { id: 'problem', label: 'Problem' },
                { id: 'code', label: 'Code' },
                { id: 'results', label: 'Results' },
              ]}
            />
          </div>
          {/* Hidden rather than unmounted: switching tabs must not lose undo history or scroll position. */}
          <div className="bench">
            {(['problem', 'code', 'results'] as const).map((p) => (
              <div key={p} role="tabpanel" id={`${base}m-panel-${p}`} aria-labelledby={`${base}m-tab-${p}`} className={cn('pane-slot', p !== pane && 'hidden')}>
                {p === 'problem' ? leftPane : p === 'code' ? codePane : resultPane}
              </div>
            ))}
          </div>
          <div className="thumb-bar">{actions}</div>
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
