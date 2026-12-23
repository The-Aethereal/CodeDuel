'use client';

import { Circle, CheckCircle, CircleHalf, MagnifyingGlass, X } from '@phosphor-icons/react';
import type { Difficulty, ProblemListItem, ProblemListQuery, SolveState } from '@codeduel/shared';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input, Segmented, Select } from '@/components/ui/field';
import { Kbd } from '@/components/ui/kbd';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState, ErrorState, SkeletonRows } from '@/components/ui/states';
import { DifficultyLabel } from '@/components/verdict';
import { cn } from '@/lib/cn';
import { formatCount, formatPercent, plural } from '@/lib/format';
import { useDaily, useProblems, useTags } from '@/lib/queries';
import { useSession } from '@/lib/use-session';
import { useShortcut } from '@/lib/use-shortcut';

const LIMIT = 50;
const SORTS = ['newest', 'title', 'difficulty', 'acceptance'] as const;
type Sort = (typeof SORTS)[number];

function SolveGlyph({ state }: { state: SolveState | undefined }) {
  if (state === 'solved') return <CheckCircle size={15} className="text-pass" aria-label="Solved" />;
  if (state === 'attempted') return <CircleHalf size={15} className="text-slow" aria-label="Attempted" />;
  return <Circle size={15} className="text-line-strong" aria-label={state ? 'Not tried yet' : undefined} aria-hidden={!state} />;
}

function DailyStrip() {
  const { data } = useDaily();
  if (!data) return <div className="mb-4 h-[46px] border-y border-line" />;
  return (
    <Link href={`/problems/${data.problem.slug}`} className="group mb-4 flex h-[46px] items-center gap-4 border-y border-line px-3 text-sm hover:bg-hover">
      <span className="shrink-0 text-xs text-you">Today&rsquo;s problem</span>
      <span className="min-w-0 flex-1 truncate font-medium group-hover:underline">{data.problem.title}</span>
      <DifficultyLabel value={data.problem.difficulty} />
      <span className="hidden text-xs text-muted sm:inline">
        {data.solved_by_me ? 'You solved it' : data.solved_today === 0 ? 'Nobody has solved it today' : `${plural(data.solved_today, 'person', 'people')} solved it today`}
      </span>
    </Link>
  );
}

/** Filters live in the URL so a list can be shared, bookmarked and returned to with Back. */
function useFilters() {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const get = (k: string) => params.get(k) ?? undefined;
  const query: ProblemListQuery & { page: number } = {
    search: get('q'),
    difficulty: (['easy', 'medium', 'hard'] as const).find((d) => d === get('difficulty')),
    status: (['solved', 'attempted', 'unsolved'] as const).find((s) => s === get('status')),
    tags: get('tags'),
    sort: SORTS.find((s) => s === get('sort')) ?? 'newest',
    page: Math.max(1, Number(get('page')) || 1),
    limit: LIMIT,
  };
  const set = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params);
    if (!('page' in patch)) next.delete('page');
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    const qs = next.toString();
    router.replace(qs ? `${path}?${qs}` : path, { scroll: false });
  };
  return { query, set };
}

export function ProblemTable() {
  const { query, set } = useFilters();
  const { status } = useSession();
  const { data, error, isPlaceholderData, refetch } = useProblems(query);
  const tags = useTags();
  const [text, setText] = useState(query.search ?? '');
  const [cursor, setCursor] = useState(-1);
  const search = useRef<HTMLInputElement>(null);
  const rows = useRef<HTMLTableSectionElement>(null);
  const router = useRouter();

  const applied = query.search ?? '';
  const setRef = useRef(set);
  useEffect(() => {
    setRef.current = set;
  });
  useEffect(() => {
    if (text.trim() === applied) return;
    const t = setTimeout(() => {
      setCursor(-1);
      setRef.current({ q: text.trim() || undefined });
    }, 180);
    return () => clearTimeout(t);
  }, [text, applied]);

  const items = data?.items ?? [];
  const move = (d: number) => {
    const next = Math.min(items.length - 1, Math.max(0, cursor + d));
    setCursor(next);
    rows.current?.children[next]?.scrollIntoView({ block: 'nearest' });
  };
  useShortcut('listNext', () => move(1), items.length > 0);
  useShortcut('listPrev', () => move(-1), items.length > 0);
  useShortcut('listOpen', () => router.push(`/problems/${items[cursor]!.slug}`), !!items[cursor]);
  useShortcut('listSearch', () => search.current?.focus());

  const selected = query.tags?.split(',').filter(Boolean) ?? [];
  const setTags = (list: string[]) => set({ tags: list.join(',') || undefined });
  const filtered = !!(query.search || query.difficulty || query.status || selected.length);
  const clear = () => {
    setText('');
    set({ q: undefined, difficulty: undefined, status: undefined, tags: undefined });
  };
  return (
    <>
      <DailyStrip />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative min-w-52 flex-1 sm:max-w-72">
          <MagnifyingGlass size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-faint" />
          <Input
            ref={search}
            type="search"
            aria-label="Search problems"
            placeholder="Search by title"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') e.currentTarget.blur();
              if (e.key === 'ArrowDown') {
                e.currentTarget.blur();
                move(1);
              }
            }}
            className="pl-8 pr-8"
          />
          <span className="hidden md:block">
            <Kbd id="listSearch" className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-faint" />
          </span>
        </div>
        <Segmented
          hideLabel
          label="Difficulty"
          value={query.difficulty ?? 'all'}
          onChange={(v) => set({ difficulty: v === 'all' ? undefined : v })}
          options={[
            { value: 'all', label: 'All' },
            { value: 'easy', label: 'Easy' },
            { value: 'medium', label: 'Medium' },
            { value: 'hard', label: 'Hard' },
          ]}
        />
        {status === 'authenticated' && (
          <Select aria-label="Progress" className="w-32" value={query.status ?? ''} onChange={(e) => set({ status: e.target.value || undefined })}>
            <option value="">Any progress</option>
            <option value="unsolved">Not tried</option>
            <option value="attempted">Attempted</option>
            <option value="solved">Solved</option>
          </Select>
        )}
        <Select aria-label="Add a tag filter" className="w-32" value="" onChange={(e) => e.target.value && setTags([...selected, e.target.value])}>
          <option value="">Add a tag</option>
          {tags.data?.filter((t) => !selected.includes(t.name)).map((t) => (
            <option key={t.id} value={t.name}>
              {t.name}
            </option>
          ))}
        </Select>
        <Select aria-label="Sort" className="w-36 sm:ml-auto" value={query.sort} onChange={(e) => set({ sort: e.target.value === 'newest' ? undefined : (e.target.value as Sort) })}>
          <option value="newest">Newest first</option>
          <option value="title">Title</option>
          <option value="difficulty">Easiest first</option>
          <option value="acceptance">Most accepted</option>
        </Select>
      </div>
      {selected.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          {selected.map((t) => (
            <button key={t} type="button" aria-label={`Remove the tag ${t}`} onClick={() => setTags(selected.filter((x) => x !== t))} className="flex h-6 items-center gap-1.5 rounded-md bg-you-wash px-2 text-xs text-you hover:bg-hover">
              {t} <X size={11} />
            </button>
          ))}
        </div>
      )}
      {error && !data ? (
        <ErrorState title="Problems did not load" error={error} onRetry={() => void refetch()} />
      ) : !data ? (
        <SkeletonRows rows={14} className="border-y border-line" />
      ) : items.length === 0 ? (
        <div className="border-y border-line">
          <EmptyState title={filtered ? 'No problem matches these filters' : 'No problems yet'} action={filtered && <Button onClick={clear}>Clear the filters</Button>}>
            {filtered ? 'Try fewer tags or a shorter search.' : 'An admin can add the first one.'}
          </EmptyState>
        </div>
      ) : (
        <>
          <table aria-busy={isPlaceholderData} className={cn('w-full table-fixed border-b border-line text-sm transition-opacity', isPlaceholderData && 'opacity-60')}>
            <thead className="text-left text-xs text-faint">
              <tr className="border-b border-line [&>th]:h-8 [&>th]:px-3 [&>th]:font-normal">
                <th className="w-9">
                  <span className="sr-only">Progress</span>
                </th>
                <th>Title</th>
                <th className="hidden w-[34%] lg:table-cell">Tags</th>
                <th className="w-24">Difficulty</th>
                <th className="hidden w-24 text-right sm:table-cell">Accepted</th>
                <th className="hidden w-24 text-right md:table-cell">Attempts</th>
              </tr>
            </thead>
            <tbody ref={rows}>
              {items.map((p, i) => (
                <Row key={p.id} p={p} selected={i === cursor} onHover={() => cursor !== -1 && setCursor(-1)} />
              ))}
            </tbody>
          </table>
          <div className="flex items-center justify-between">
            <p className="hidden py-2 text-xs text-faint md:flex md:items-center md:gap-2">
              <Kbd id="listNext" /> <Kbd id="listPrev" /> to move, <Kbd id="listOpen" /> to open
            </p>
            <Pagination page={query.page} limit={LIMIT} total={data.total} onPage={(p) => set({ page: p > 1 ? String(p) : undefined })} />
          </div>
        </>
      )}
    </>
  );
}

function Row({ p, selected, onHover }: { p: ProblemListItem & { difficulty: Difficulty }; selected: boolean; onHover: () => void }) {
  return (
    <tr
      onPointerMove={onHover}
      aria-selected={selected || undefined}
      className={cn('relative border-b border-line last:border-0 [&>td]:h-9 [&>td]:px-3', selected ? 'bg-you-wash shadow-[inset_2px_0_0_var(--you-mark)]' : 'hover:bg-hover')}
    >
      <td>
        <SolveGlyph state={p.user_status} />
      </td>
      <td className="truncate">
        <Link href={`/problems/${p.slug}`} className="font-medium after:absolute after:inset-0">
          {p.title}
        </Link>
      </td>
      <td className="hidden truncate text-xs text-faint lg:table-cell">{p.tags.map((t) => t.name).join(', ')}</td>
      <td>
        <DifficultyLabel value={p.difficulty} />
      </td>
      <td className="num hidden text-right text-xs text-muted sm:table-cell">{formatPercent(p.accepted, p.submissions)}</td>
      <td className="num hidden text-right text-xs text-muted md:table-cell">{formatCount(p.submissions)}</td>
    </tr>
  );
}
