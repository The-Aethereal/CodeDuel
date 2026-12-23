'use client';

import { Pause, Play, SkipBack, SkipForward } from '@phosphor-icons/react';
import { LANGUAGES, type DuelRecap, type DuelReplay } from '@codeduel/shared';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CodeEditor, type EditorInstance } from '@/components/code-editor';
import { Piste } from '@/components/piste';
import { IconButton } from '@/components/ui/button';
import { Segmented } from '@/components/ui/field';
import { TabList } from '@/components/ui/tabs';
import { cn } from '@/lib/cn';
import { formatElapsed } from '@/lib/format';
import { frameAt, scoreAt, scoreSteps } from '@/lib/replay';
import { useMedia } from '@/lib/use-media';
import { useShortcut } from '@/lib/use-shortcut';
import { TimelineChart } from './timeline-chart';

const SPEEDS = ['1', '4', '10', '30'] as const;
type Speed = (typeof SPEEDS)[number];

function Track({ frames, at, side, username, total, passed }: { frames: DuelReplay['tracks'][number]['frames']; at: number; side: 'you' | 'opp'; username: string; total: number; passed: number }) {
  const editor = useRef<EditorInstance | null>(null);
  const index = frameAt(frames, at);
  const frame = frames[Math.max(0, index)];
  const source = index < 0 ? '' : (frame?.source ?? '');
  const previous = useRef('');
  useEffect(() => {
    const before = previous.current.split('\n');
    const after = source.split('\n');
    previous.current = source;
    const line = after.findIndex((l, i) => l !== before[i]);
    // Follow the typing, as if looking over the player's shoulder.
    if (line >= 0) editor.current?.revealLineInCenterIfOutsideViewport(line + 1);
  }, [source]);
  return (
    <section aria-label={`${username}'s editor`} className="flex min-w-0 flex-col">
      <header className="flex h-8 items-center gap-2 border-b border-line bg-panel px-3 text-xs">
        <i aria-hidden className={cn('h-3 w-1', side === 'you' ? 'bg-you-mark' : 'bg-opp-mark')} />
        <span className="truncate font-medium">{username}</span>
        <span className="text-faint">{frame ? LANGUAGES[frame.language].name : ''}</span>
        <span className="num ml-auto text-muted">
          {passed}/{total}
        </span>
      </header>
      {frames.length === 0 ? (
        <p className="p-4 text-sm text-muted">Nothing was recorded for {username}.</p>
      ) : (
        <CodeEditor
          className="h-[46dvh] min-h-64"
          compact
          readOnly
          label={`${username}'s code at ${formatElapsed(at)}`}
          language={frame?.language ?? 'plaintext'}
          value={source}
          onReady={(e) => {
            editor.current = e;
          }}
        />
      )}
    </section>
  );
}

export function ReplayPlayer({ recap, replay }: { recap: DuelRecap; replay: DuelReplay }) {
  const end = Math.max(1000, replay.duration_ms, recap.elapsed_ms);
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>('10');
  const [mobile, setMobile] = useState(recap.players[0]?.id ?? '');
  const wide = useMedia('(min-width: 860px)', true);
  const steps = useMemo(() => recap.players.map((p) => scoreSteps(recap.timeline, p.id)), [recap]);
  const events = useMemo(() => recap.timeline.filter((e) => e.type === 'judged').map((e) => e.at_ms), [recap]);
  const total = Math.max(1, ...recap.players.map((p) => p.total_tests));

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const delta = (now - last) * Number(speed);
      last = now;
      setAt((t) => Math.min(end, t + delta));
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing, speed, end]);
  const finished = at >= end;
  if (finished && playing) setPlaying(false);

  const seek = (ms: number) => setAt(Math.min(end, Math.max(0, ms)));
  const toggle = () => {
    if (finished) setAt(0);
    setPlaying(!playing);
  };
  const jump = (dir: 1 | -1) => seek(dir > 0 ? (events.find((t) => t > at + 50) ?? end) : (events.findLast((t) => t < at - 1500) ?? 0));
  const changeSpeed = (d: number) => setSpeed(SPEEDS[Math.min(SPEEDS.length - 1, Math.max(0, SPEEDS.indexOf(speed) + d))]!);
  useShortcut('replayToggle', toggle);
  useShortcut('replayBack', () => seek(at - 5000));
  useShortcut('replayForward', () => seek(at + 5000));
  useShortcut('replayPrevEvent', () => jump(-1));
  useShortcut('replayNextEvent', () => jump(1));
  useShortcut('replayFaster', () => changeSpeed(1));
  useShortcut('replaySlower', () => changeSpeed(-1));

  const tracks = recap.players.map((p, i) => ({
    p,
    side: i === 0 ? ('you' as const) : ('opp' as const),
    frames: replay.tracks.find((t) => t.user_id === p.id)?.frames ?? [],
    passed: scoreAt(steps[i]!, at).passed,
  }));
  const visible = wide ? tracks : tracks.filter((t) => t.p.id === mobile);
  return (
    <div>
      <TimelineChart recap={recap} playhead={at} onSeek={seek} />
      <div className="mt-4 overflow-hidden rounded-md border border-line">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-2 border-b border-line bg-panel px-2 py-1.5">
          <IconButton label="Previous submission" shortcut="replayPrevEvent" onClick={() => jump(-1)}>
            <SkipBack size={16} />
          </IconButton>
          <IconButton label={playing ? 'Pause' : finished ? 'Play again' : 'Play'} shortcut="replayToggle" onClick={toggle} className="text-fg!">
            {playing ? <Pause size={17} /> : <Play size={17} />}
          </IconButton>
          <IconButton label="Next submission" shortcut="replayNextEvent" onClick={() => jump(1)}>
            <SkipForward size={16} />
          </IconButton>
          <span className="num w-[104px] text-xs">
            {formatElapsed(at)} <span className="text-faint">/ {formatElapsed(end)}</span>
          </span>
          <input
            type="range"
            aria-label="Position in the duel"
            aria-valuetext={formatElapsed(at)}
            min={0}
            max={end}
            step={250}
            value={at}
            onChange={(e) => seek(e.target.valueAsNumber)}
            className="order-last h-5 min-w-40 flex-1 basis-full accent-you-mark sm:order-none sm:basis-0"
          />
          <Segmented hideLabel label="Speed" value={speed} onChange={setSpeed} options={SPEEDS.map((s) => ({ value: s, label: `${s}x` }))} />
        </div>
        <div className="border-b border-line px-3 py-2">
          <Piste size="sm" total={total} left={tracks[0]?.passed ?? 0} right={tracks[1]?.passed ?? 0} leftName={tracks[0]?.p.username ?? ''} rightName={tracks[1]?.p.username ?? ''} />
        </div>
        {!wide && (
          <TabList label="Player" idBase="replay" value={mobile} onChange={setMobile} className="border-b border-line px-1.5" tabs={recap.players.map((p) => ({ id: p.id, label: p.username }))} />
        )}
        <div className="grid divide-line md:grid-cols-2 md:divide-x">
          {visible.map((t) => (
            <Track key={t.p.id} frames={t.frames} at={at} side={t.side} username={t.p.username} total={total} passed={t.passed} />
          ))}
        </div>
      </div>
    </div>
  );
}
