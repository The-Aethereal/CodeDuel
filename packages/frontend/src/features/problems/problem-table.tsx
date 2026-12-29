'use client';

import { ArrowRight, CheckCircle, Circle, CircleHalf, MagnifyingGlass, X } from '@phosphor-icons/react';
import type { ProblemListItem, ProblemListQuery, SolveState } from '@codeduel/shared';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input, Segmented, Select } from '@/components/ui/field';
import { Kbd } from '@/components/ui/kbd';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState, ErrorState, Skeleton, SkeletonRows } from '@/components/ui/states';
import { DifficultyLabel } from '@/components/verdict';
import { formatCount, formatPercent, plural } from '@/lib/format';
import { useDaily, useProblems, useStart, useTags } from '@/lib/queries';
import { GettingStarted } from '../start/getting-started';
import { useSession } from '@/lib/use-session';
import { useShortcut } from '@/lib/use-shortcut';

const LIMIT = 50;
const SORTS = ['newest', 'title', 'difficulty', 'acceptance'] as const;
type Sort = (typeof SORTS)[number];

function SolveGlyph({ state }: { state: SolveState | undefined }) {
  if (state === 'solved') return <CheckCircle size={18} weight="fill" className="text-pass" aria-label="Solved" />;
  if (state === 'attempted') return <CircleHalf size={18} weight="regular" className="text-slow" aria-label="Attempted" />;
  return <Circle size={18} weight="regular" className="text-line-strong" aria-label={state ? 'Not tried yet' : undefined} aria-hidden={!state} />;
}

/** The one thing on this page that changes every day, so it is the one thing that is large. */
function Daily() {
  const { data, error } = useDaily();
  const signedIn = useSession().status === 'authenticated';
  const start = useStart().data;
  // While somebody is still taking their first steps, those come first.
  const quiet = start?.show && start.steps.some((s) => s.id !== 'return' && !s.done_at);
  if (error && !data) return null;
  if (!data) {
    return (
      <div className="daily" aria-hidden>
        <Skeleton className="h-4 w-32" />
        <Skeleton className="daily-title h-10 w-80 max-w-full" />
        <Skeleton className="daily-facts h-5 w-56" />
      </div>
    );
  }
  const { problem, solved_by_me, solved_24h } = data;
  return (
    <Link href={`/problems/${problem.slug}`} className="daily">
      <span className="label">Today&rsquo;s problem{signedIn && ' at your level'}</span>
      <span className="daily-title">{problem.title}</span>
      <span className="facts daily-facts">
        <DifficultyLabel value={problem.difficulty} />
        <span>{solved_by_me ? 'You solved it' : solved_24h === 0 ? 'Nobody has solved it in the last day' : `${plural(solved_24h, 'person', 'people')} solved it in the last day`}</span>
      </span>
      <span className="btn daily-go" data-variant={solved_by_me || quiet ? 'secondary' : 'primary'} data-size="lg">
        <span className="btn-face">
          <span className="btn-label">{solved_by_me ? 'Open it again' : 'Solve it'}</span>
          <ArrowRight size={18} aria-hidden />
        </span>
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

  const setRef = useRef(set);
  useEffect(() => {
    setRef.current = set;
  });
  // One pending search at most, so clearing the filters can call it off instead of racing it.
  const typing = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(typing.current), []);
  const onSearch = (value: string) => {
    setText(value);
    clearTimeout(typing.current);
    typing.current = setTimeout(() => {
      setCursor(-1);
      setRef.current({ q: value.trim() || undefined });
    }, 180);
  };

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
    clearTimeout(typing.current);
    setText('');
    set({ q: undefined, difficulty: undefined, status: undefined, tags: undefined });
  };
  return (
    <>
      <GettingStarted />
      <Daily />
      <div className="filters" role="search">
        <div className="filter-search">
          <MagnifyingGlass size={17} aria-hidden />
          <Input
            ref={search}
            type="search"
            aria-label="Search problems"
            placeholder="Search by title"
            value={text}
            onChange={(e) => onSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') e.currentTarget.blur();
              if (e.key === 'ArrowDown') {
                e.currentTarget.blur();
                move(1);
              }
            }}
          />
          <Kbd id="listSearch" />
        </div>
        <Segmented
          hideLabel
          label="Difficulty"
          className="filter-difficulty"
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
          <Select aria-label="Progress" data-set={!!query.status || undefined} value={query.status ?? ''} onChange={(e) => set({ status: e.target.value || undefined })}>
            <option value="">Any progress</option>
            <option value="unsolved">Not tried</option>
            <option value="attempted">Attempted</option>
            <option value="solved">Solved</option>
          </Select>
        )}
        <Select aria-label="Add a tag filter" value="" onChange={(e) => e.target.value && setTags([...selected, e.target.value])}>
          <option value="">Add a tag</option>
          {tags.data?.filter((t) => !selected.includes(t.name)).map((t) => (
            <option key={t.id} value={t.name}>
              {t.name}
            </option>
          ))}
        </Select>
        <Select aria-label="Sort" className="filter-sort" value={query.sort} onChange={(e) => set({ sort: e.target.value === 'newest' ? undefined : (e.target.value as Sort) })}>
          <option value="newest">Newest first</option>
          <option value="title">Title</option>
          <option value="difficulty">Easiest first</option>
          <option value="acceptance">Most accepted</option>
        </Select>
      </div>
      <div className="filter-state">
        <p role="status">{data ? (filtered ? `${plural(data.total, 'problem')} found` : plural(data.total, 'problem')) : '\u00a0'}</p>
        {selected.map((t) => (
          <button key={t} type="button" className="filter-tag" aria-label={`Remove the tag ${t}`} onClick={() => setTags(selected.filter((x) => x !== t))}>
            {t} <X size={13} aria-hidden />
          </button>
        ))}
        {filtered && items.length > 0 && (
          <button type="button" className="filter-clear" onClick={clear}>
            Clear the filters
          </button>
        )}
      </div>
      {error && !data ? (
        <ErrorState title="Problems did not load" error={error} onRetry={() => void refetch()} />
      ) : !data ? (
        <SkeletonRows rows={14} />
      ) : items.length === 0 ? (
        <EmptyState title={filtered ? 'No problem matches these filters' : 'No problems yet'} action={filtered && <Button onClick={clear}>Clear the filters</Button>}>
          {filtered ? 'Try fewer tags or a shorter search.' : 'An admin can add the first one.'}
        </EmptyState>
      ) : (
        <>
          <table aria-busy={isPlaceholderData} className="table problem-list">
            <thead>
              <tr>
                <th className="col-state">
                  <span className="sr-only">Progress</span>
                </th>
                <th>Title</th>
                <th className="col-tags">Tags</th>
                <th className="col-difficulty">Difficulty</th>
                <th className="col-count r">Accepted</th>
                <th className="col-count col-attempts r">Attempts</th>
              </tr>
            </thead>
            <tbody ref={rows}>
              {items.map((p, i) => (
                <Row key={p.id} p={p} selected={i === cursor} onHover={() => cursor !== -1 && setCursor(-1)} />
              ))}
            </tbody>
          </table>
          <div className="list-foot">
            <p>
              <Kbd id="listNext" /> <Kbd id="listPrev" /> to move, <Kbd id="listOpen" /> to open
            </p>
            <Pagination page={query.page} limit={LIMIT} total={data.total} onPage={(p) => set({ page: p > 1 ? String(p) : undefined })} />
          </div>
        </>
      )}
    </>
  );
}

function Row({ p, selected, onHover }: { p: ProblemListItem; selected: boolean; onHover: () => void }) {
  return (
    <tr onPointerMove={onHover} aria-selected={selected || undefined} data-state={p.user_status}>
      <td className="col-state">
        <SolveGlyph state={p.user_status} />
      </td>
      <td className="col-title">
        <Link href={`/problems/${p.slug}`}>{p.title}</Link>
      </td>
      <td className="col-tags">{p.tags.map((t) => t.name).join(', ')}</td>
      <td className="col-difficulty">
        <DifficultyLabel value={p.difficulty} />
      </td>
      <td className="col-count num r">{formatPercent(p.accepted, p.submissions, 0)}</td>
      <td className="col-count col-attempts num r">{formatCount(p.submissions)}</td>
    </tr>
  );
}
