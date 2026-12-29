'use client';

import { Pause, Play, SkipBack, SkipForward } from '@phosphor-icons/react';
import { LANGUAGES, shownName, type DuelRecap, type DuelRecapPlayer, type DuelReplay } from '@codeduel/shared';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CodeEditor, type EditorInstance } from '@/components/code-editor';
import { Digits } from '@/components/digits';
import { Piste } from '@/components/piste';
import { Button, IconButton } from '@/components/ui/button';
import { CopyButton } from '@/components/ui/copy-button';
import { Segmented } from '@/components/ui/field';
import { TabList } from '@/components/ui/tabs';
import { formatElapsed } from '@/lib/format';
import { adjacentVerdict, frameAt, replayEnd, scoreAt, scoreSteps } from '@/lib/replay';
import { useMedia } from '@/lib/use-media';
import { useShortcut } from '@/lib/use-shortcut';
import { TimelineChart } from './timeline-chart';

const SPEEDS = ['1', '4', '10', '30'] as const;
type Speed = (typeof SPEEDS)[number];
type Showing = 'typed' | 'best';
type Frames = DuelReplay['tracks'][number]['frames'];
const NO_FRAMES: Frames = [];

/** One player's code: either what their editor held at this moment, or the best solution they submitted. */
function CodePane({ player, side, showing, frames, at, score, tabbed }: { player: DuelRecapPlayer; side: 'you' | 'opp'; showing: Showing; frames: Frames; at: number; score: string; tabbed: boolean }) {
  const editor = useRef<EditorInstance | null>(null);
  const index = frameAt(frames, at);
  const best = showing === 'best';
  const source = best ? (player.source_code ?? '') : index < 0 ? '' : frames[index]!.source;
  const language = best ? player.best?.language : frames[Math.max(0, index)]?.language;
  const missing = best ? !player.source_code || !player.best : frames.length === 0;
  const previous = useRef('');
  useEffect(() => {
    const before = previous.current.split('\n');
    const after = source.split('\n');
    previous.current = source;
    if (best) return editor.current?.setScrollTop(0);
    const line = after.findIndex((l, i) => l !== before[i]);
    // Follow the typing, as if looking over the player's shoulder.
    if (line >= 0) editor.current?.revealLineInCenterIfOutsideViewport(line + 1);
  }, [source, best]);
  return (
    <section
      className="pane"
      data-side={side}
      {...(tabbed ? { role: 'tabpanel', id: `replay-panel-${player.id}`, 'aria-labelledby': `replay-tab-${player.id}` } : { 'aria-label': best ? `${shownName(player)}, best solution` : `${shownName(player)}, editor` })}
    >
      <header className="pane-bar">
        <span className="name">{shownName(player)}</span>
        {language && <span className="pane-note">{LANGUAGES[language].name}</span>}
        <span className="spring" />
        <span className="num">{score}</span>
        {source && <CopyButton text={source} label={`Copy the code of ${shownName(player)}`} />}
      </header>
      {missing ? (
        <p className="p-4 text-muted">{best ? (player.best ? `${player.username} has deleted their account, and their code with it.` : `${player.username} did not submit anything.`) : `Nothing was recorded for ${player.username}.`}</p>
      ) : (
        <CodeEditor
          className="flex-1"
          compact
          readOnly
          label={best ? `${shownName(player)}, solution` : `${shownName(player)}, code at ${formatElapsed(at)}`}
          language={language ?? 'plaintext'}
          value={source}
          onReady={(e) => {
            editor.current = e;
          }}
        />
      )}
    </section>
  );
}

/**
 * The bout, start to finish. One playhead drives the score, the strip, the chart and both editors. It
 * opens at the end, on the result. Without a replay the same view stands still: the chart can be read
 * and the code is what each player submitted.
 */
export function Replay({ recap, replay, moment, status, aside, locked }: {
  recap: DuelRecap;
  /** Where a shared link points, in milliseconds. */
  moment?: number | undefined;
  replay: DuelReplay | undefined;
  /** What to say in place of the controls while there is nothing to control. */
  status: ReactNode;
  aside: ReactNode;
  /** Stands in for the code when the visitor may not read it, or it is still on its way. */
  locked: ReactNode;
}) {
  const end = useMemo(
    () => Math.max(replayEnd(recap.elapsed_ms, recap.timeline), replay?.duration_ms ?? 0, ...(replay?.tracks.map((t) => t.frames.at(-1)?.at_ms ?? 0) ?? [])),
    [recap, replay],
  );
  const ready = !!replay;
  // Null is the end, wherever that turns out to be once the replay has loaded.
  const [position, setPosition] = useState<number | null>(moment ?? null);
  // Until the replay is here nothing can move, so the page shows the result.
  const at = position === null || !ready ? end : Math.min(end, position);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>('10');
  const [picked, setPicked] = useState<Showing | null>(null);
  const [mobile, setMobile] = useState(recap.players[0]?.id ?? '');
  const wide = useMedia('(min-width: 860px)', true);
  const steps = useMemo(() => recap.players.map((p) => scoreSteps(recap.timeline, p.id)), [recap]);
  const events = useMemo(() => recap.timeline.filter((e) => e.type === 'judged').map((e) => e.at_ms), [recap]);
  const total = Math.max(1, ...recap.players.map((p) => p.total_tests));
  const finished = at >= end;
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    if (ready && moment !== undefined) root.current?.scrollIntoView({ block: 'start' });
  }, [ready, moment]);

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      // A background tab that wakes up must not fast-forward through the duel.
      const delta = Math.max(0, Math.min(250, now - last)) * Number(speed);
      if (delta < 50) {
        frame = requestAnimationFrame(step);
        return;
      }
      last = now;
      setPosition((t) => Math.min(end, (t ?? end) + delta));
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing, speed, end]);
  if (finished && playing) setPlaying(false);

  // Moving through time means watching the editors again, whatever was on show before.
  const seek = (ms: number) => {
    setPlaying(false);
    setPicked(null);
    setPosition(Math.min(end, Math.max(0, ms)));
  };
  const toggle = () => {
    setPicked(null);
    if (finished) setPosition(0);
    setPlaying(!playing);
  };
  const jump = (dir: 1 | -1) => seek(adjacentVerdict(events, at, dir, end));
  const link = typeof window === 'undefined' ? '' : `${window.location.origin}/duels/${recap.code}/recap?t=${Math.floor(at)}`;
  const changeSpeed = (d: number) => setSpeed(SPEEDS[Math.min(SPEEDS.length - 1, Math.max(0, SPEEDS.indexOf(speed) + d))]!);
  useShortcut('replayToggle', toggle, ready);
  useShortcut('replayBack', () => seek(at - 5000), ready);
  useShortcut('replayForward', () => seek(at + 5000), ready);
  useShortcut('replayPrevEvent', () => jump(-1), ready);
  useShortcut('replayNextEvent', () => jump(1), ready);
  useShortcut('replayFaster', () => changeSpeed(1), ready);
  useShortcut('replaySlower', () => changeSpeed(-1), ready);

  const showing: Showing = !ready ? 'best' : (picked ?? (finished ? 'best' : 'typed'));
  const sides = recap.players.map((p, i) => ({
    p,
    side: i === 0 ? ('you' as const) : ('opp' as const),
    frames: replay?.tracks.find((t) => t.user_id === p.id)?.frames ?? NO_FRAMES,
    passed: finished ? p.best_passed : scoreAt(steps[i]!, at).passed,
  }));
  const [a, b] = sides;
  return (
    <section ref={root} id="replay" aria-label="The duel" className="replay">
      <div className="replay-deck" data-live={ready || undefined}>
        <div className="replay-bar">
          {ready ? (
            <>
              <div className="replay-keys">
                <IconButton label="Previous verdict" shortcut="replayPrevEvent" onClick={() => jump(-1)}>
                  <SkipBack size={18} aria-hidden />
                </IconButton>
                <Button className="replay-toggle" icon={playing ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />} onClick={toggle}>
                  {playing ? 'Pause' : finished ? 'Replay' : 'Play'}
                </Button>
                <IconButton label="Next verdict" shortcut="replayNextEvent" onClick={() => jump(1)}>
                  <SkipForward size={18} aria-hidden />
                </IconButton>
              </div>
              <p className="replay-time num">
                <span className="strong">{formatElapsed(at)}</span> / {formatElapsed(end)}
              </p>
              <Segmented hideLabel label="Speed" className="replay-speed" value={speed} onChange={setSpeed} options={SPEEDS.map((s) => ({ value: s, label: `${s}x` }))} />
            </>
          ) : (
            <div className="replay-status">{status}</div>
          )}
          <p className="replay-score num">
            <span className="you">
              <Digits value={String(a?.passed ?? 0)} />
            </span>
            {b && (
              <>
                <span className="muted"> to </span>
                <span className="opp">
                  <Digits value={String(b.passed)} />
                </span>
              </>
            )}
          </p>
        </div>
        <Piste size="lg" total={total} left={a?.passed ?? 0} right={b?.passed ?? 0} leftName={a?.p.username ?? ''} rightName={b ? shownName(b.p) : ''} />
      </div>
      <div className="recap-grid">
        <div>
          <div className="timeline-head">
            <h2 className="h2">How it went</h2>
            {ready && (
              <CopyButton text={link} label="Copy a link to this moment">
                Copy timestamp
              </CopyButton>
            )}
          </div>
          <TimelineChart
            recap={recap}
            end={end}
            at={at}
            onSeek={
              ready ? seek : undefined
            }
          />
        </div>
        <div>
          <h2 className="h2">{b ? 'Side by side' : 'In numbers'}</h2>
          {aside}
        </div>
      </div>
      <div className="code-head">
        <h2 className="h2">{showing === 'best' ? 'Best solutions' : `Both editors at ${formatElapsed(at)}`}</h2>
        {ready && (
          <Segmented
            hideLabel
            label="Code to show"
            value={showing}
            onChange={(v) => {
              setPlaying(false);
              setPicked(v);
            }}
            options={[
              { value: 'typed', label: 'As typed' },
              { value: 'best', label: 'Best solutions' },
            ]}
          />
        )}
      </div>
      {locked ?? (
        <>
          {!wide && <TabList label="Player" idBase="replay" value={mobile} onChange={setMobile} className="code-tabs" tabs={recap.players.map((p) => ({ id: p.id, label: shownName(p) }))} />}
          <div className="solutions">
            {sides
              .filter((s) => wide || s.p.id === mobile)
              .map((s) => (
                <CodePane key={s.p.id} player={s.p} side={s.side} showing={showing} frames={s.frames} at={at} score={`${showing === 'best' ? s.p.best_passed : s.passed}/${total}`} tabbed={!wide} />
              ))}
          </div>
        </>
      )}
    </section>
  );
}
