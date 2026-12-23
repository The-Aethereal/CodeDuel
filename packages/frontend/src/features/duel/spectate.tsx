'use client';

import { Eye } from '@phosphor-icons/react';
import { VERDICT_META, type DuelPlayer, type DuelView } from '@codeduel/shared';
import { Piste } from '@/components/piste';
import { Rating, UserLink } from '@/components/player';
import { VerdictLabel } from '@/components/verdict';
import { cn } from '@/lib/cn';
import { capitalize, formatClock, plural } from '@/lib/format';
import { useServerNow } from '@/lib/use-now';
import type { FeedItem } from './use-duel';
import { awaitingEarlier, EarlierPending, DuelClock, isJudging } from './duel-header';

function Side({ p, right = false }: { p: DuelPlayer | undefined; right?: boolean }) {
  if (!p) return <div />;
  return (
    <div className={cn('min-w-0', right && 'text-right')}>
      <UserLink username={p.username} className={cn('block text-lg', right ? 'text-opp' : 'text-you')} />
      <Rating rating={p.rating} rd={p.rd} showTier className="text-sm" />
      <p className="num mt-3 text-3xl font-semibold">
        {p.passed_tests}
        <span className="text-lg font-normal text-faint">/{p.total_tests || '\u2013'}</span>
      </p>
      <p className="mt-1 text-sm text-muted">
        {p.attempts === 0 ? 'No attempts yet' : plural(p.attempts, 'attempt')}
        {p.last_verdict && (
          <>
            , {isJudging(p) ? <span className="animate-blink">judging now</span> : <>last <VerdictLabel status={p.last_verdict} /></>}
          </>
        )}
      </p>
      {!p.connected && <p className="mt-1 text-sm">Disconnected</p>}
    </div>
  );
}

export function Spectate({ view, feed }: { view: DuelView; feed: FeedItem[] }) {
  const now = useServerNow(250);
  const [a, b] = view.players;
  const solver = awaitingEarlier(view);
  const total = Math.max(a?.total_tests ?? 0, b?.total_tests ?? 0);
  const name = (id: string) => view.players.find((p) => p.id === id);
  return (
    <div className="page max-w-4xl! pt-8">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h1 className="text-xl font-semibold tracking-tight">{view.problem?.title ?? 'Live duel'}</h1>
        <DuelClock view={view} now={now} className="text-2xl" />
      </div>
      <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-muted">
        {capitalize(view.difficulty)}, {view.rated ? 'rated' : 'casual'}
        <span className="flex items-center gap-1.5">
          <Eye size={14} /> <span className="num">{view.spectators}</span> watching
        </span>
      </p>
      <Piste className="mt-6" size="lg" total={total} left={a?.passed_tests ?? 0} right={b?.passed_tests ?? 0} active={isJudging(a)} leftName={a?.username ?? ''} rightName={b?.username ?? ''} />
      {solver && (
        <p role="status" className="mt-3 text-sm">
          <EarlierPending solver={solver} />
        </p>
      )}
      <div className="mt-4 grid grid-cols-2 gap-6">
        <Side p={a} />
        <Side p={b} right />
      </div>
      <div className="mt-8 grid gap-8 border-t border-line pt-4 md:grid-cols-[1fr_260px]">
        <section aria-label="Attempts" aria-live="polite">
          <h2 className="mb-1 text-sm font-medium">Attempts since you arrived</h2>
          {feed.length === 0 ? (
            <p className="text-sm text-muted">Nothing yet. Each verdict shows up here as it lands.</p>
          ) : (
            <ol className="divide-y divide-line">
              {feed.map((f) => {
                const p = name(f.user_id);
                return (
                  <li key={f.id} className="flex h-9 animate-rise items-center gap-3 text-sm">
                    <span className="num w-12 text-xs text-faint">{view.starts_at ? formatClock(f.at - Date.parse(view.starts_at)) : ''}</span>
                    <span className={cn('w-36 truncate font-medium', p?.id === a?.id ? 'text-you' : 'text-opp')}>{p?.username}</span>
                    <VerdictLabel status={f.status} />
                    <span className="num ml-auto text-xs text-muted">
                      {f.passed}/{f.total}
                    </span>
                    <span className="sr-only">{VERDICT_META[f.status].label}</span>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
        <aside className="text-sm text-muted">
          <h2 className="mb-1 font-medium text-fg">Why there is no code here</h2>
          <p>A spectator could pass it on to the other player. Both editors are shown second by second in the replay, as soon as the duel ends.</p>
        </aside>
      </div>
    </div>
  );
}
