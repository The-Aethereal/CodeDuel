'use client';

import {
  ChartBar, Code, Command as CommandIcon, GearSix, House, Keyboard, ListChecks, Moon, ShieldCheck, SignIn, SignOut, Sword, Target, UserCircle,
} from '@phosphor-icons/react';
import { Command } from 'cmdk';
import { useRouter } from 'next/navigation';
import { useDeferredValue, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { roomCodeSchema } from '@codeduel/shared';
import { toggleTheme } from '@/lib/preferences';
import { useDaily, useLogout, useProblems } from '@/lib/queries';
import { useSession } from '@/lib/use-session';
import type { ShortcutId } from '@/lib/shortcuts';
import { Kbd } from './ui/kbd';
import { DifficultyLabel } from './verdict';

function Item({ onSelect, icon, children, shortcut, value, aside }: { onSelect: () => void; icon: ReactNode; children: ReactNode; shortcut?: ShortcutId; value: string; aside?: ReactNode }) {
  return (
    <Command.Item
      value={value}
      onSelect={onSelect}
      className="flex h-9 cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-sm text-muted data-[selected=true]:bg-hover data-[selected=true]:text-fg"
    >
      {icon}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {aside}
      {shortcut && <Kbd id={shortcut} className="text-faint" />}
    </Command.Item>
  );
}

function PaletteBody({ close, showShortcuts }: { close: () => void; showShortcuts: () => void }) {
  const router = useRouter();
  const { user } = useSession();
  const logout = useLogout();
  const [search, setSearch] = useState('');
  const term = useDeferredValue(search.trim());
  const problems = useProblems({ search: term || undefined, limit: 6, page: 1 });
  const daily = useDaily();
  const [selected, setSelected] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  // Results arrive after the rows below them. Until someone moves the highlight it belongs on the
  // top row, or Enter would open whatever happened to be first a moment ago.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (!moved.current) setSelected(listRef.current?.querySelector('[cmdk-item]')?.getAttribute('data-value') ?? '');
    });
    return () => cancelAnimationFrame(frame);
  }, [term, problems.data]);
  const go = (href: string) => () => {
    close();
    router.push(href);
  };
  const act = (fn: () => void) => () => {
    close();
    fn();
  };
  const code = roomCodeSchema.safeParse(term);
  const isCode = code.success && code.data.length === 6 && /\d|^[A-Z]+$/.test(term);
  const heading = '[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:text-2xs [&_[cmdk-group-heading]]:text-faint';
  const problemRows = problems.data && problems.data.items.length > 0 && (
    <Command.Group heading="Problems">
      {problems.data.items.map((p) => (
        <Item
          key={p.id}
          // The server already filtered by `term`; including it stops cmdk from filtering again.
          value={`${p.title} ${p.slug} ${term}`}
          icon={<Code size={16} />}
          onSelect={go(`/problems/${p.slug}`)}
          aside={<DifficultyLabel value={p.difficulty} />}
        >
          {p.title}
        </Item>
      ))}
    </Command.Group>
  );
  return (
    <Command
      label="Command palette"
      loop
      value={selected}
      onValueChange={setSelected}
      onKeyDown={(e) => {
        if (/^(Arrow|Home|End)/.test(e.key)) moved.current = true;
      }}
      onPointerMove={() => {
        moved.current = true;
      }}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="flex h-12 shrink-0 items-center gap-2.5 border-b border-line px-3.5">
        <CommandIcon size={16} className="text-faint" />
        <Command.Input
          autoFocus
          value={search}
          onValueChange={(v) => {
            moved.current = false;
            setSearch(v);
          }}
          placeholder="Search problems, pages and actions, or enter a room code"
          className="h-full min-w-0 flex-1 bg-transparent text-sm placeholder:text-faint focus:outline-none"
        />
      </div>
      <Command.List ref={listRef} className={`min-h-0 flex-1 relative overflow-y-auto p-1.5 ${heading}`}>
        <Command.Empty className="px-2.5 py-6 text-sm text-muted">
          {problems.isFetching ? 'Searching problems' : `Nothing matches "${search}". Try part of a problem title.`}
        </Command.Empty>
        {isCode && (
          <Command.Group heading="Room" forceMount>
            <Item value={`${term} room`} icon={<Sword size={16} />} onSelect={go(`/duels/${code.data}`)}>
              Open duel room <span className="num text-fg">{code.data}</span>
            </Item>
          </Command.Group>
        )}
        {term !== '' && problemRows}
        <Command.Group heading="Go to">
          <Item value="home" shortcut="goHome" icon={<House size={16} />} onSelect={go('/')}>Home</Item>
          <Item value="problems" shortcut="goProblems" icon={<ListChecks size={16} />} onSelect={go('/problems')}>Problems</Item>
          <Item value="arena duels ranked casual queue lobby" shortcut="goDuels" icon={<Sword size={16} />} onSelect={go('/duels')}>Arena</Item>
          <Item value="bug sprint debug counterexample practice warm up" shortcut="goSprint" icon={<Code size={16} />} onSelect={go('/sprint')}>Bug Sprint</Item>
          <Item value="leaderboard ladder season" shortcut="goLeaderboard" icon={<ChartBar size={16} />} onSelect={go('/leaderboard')}>Leaderboard</Item>
          {daily.data && (
            <Item value={`daily challenge ${daily.data.problem.title}`} icon={<Target size={16} />} onSelect={go(`/problems/${daily.data.problem.slug}`)}>
              Daily challenge: {daily.data.problem.title}
            </Item>
          )}
          {user && <Item value="your profile" shortcut="goProfile" icon={<UserCircle size={16} />} onSelect={go(`/u/${user.username}`)}>Your profile</Item>}
          <Item value="settings preferences editor" shortcut="goSettings" icon={<GearSix size={16} />} onSelect={go('/settings')}>Settings</Item>
          {user?.role === 'admin' && <Item value="admin" shortcut="goAdmin" icon={<ShieldCheck size={16} />} onSelect={go('/admin')}>Admin</Item>}
        </Command.Group>
        {term === '' && problemRows}
        <Command.Group heading="Actions">
          <Item value="switch theme dark light" shortcut="theme" icon={<Moon size={16} />} onSelect={act(toggleTheme)}>Switch between dark and light</Item>
          <Item value="keyboard shortcuts help" shortcut="help" icon={<Keyboard size={16} />} onSelect={act(showShortcuts)}>Keyboard shortcuts</Item>
          {user ? (
            <Item value="sign out log out" icon={<SignOut size={16} />} onSelect={act(() => logout.mutate(false))}>Sign out</Item>
          ) : (
            <Item value="sign in log in" icon={<SignIn size={16} />} onSelect={go('/login')}>Sign in</Item>
          )}
        </Command.Group>
      </Command.List>
    </Command>
  );
}

export function CommandPalette({ open, onClose, showShortcuts }: { open: boolean; onClose: () => void; showShortcuts: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  // Layout effect: the input must hold focus before the next keystroke, not a frame later.
  useLayoutEffect(() => {
    const el = ref.current;
    if (open && el && !el.open) {
      el.showModal();
      el.querySelector('input')?.focus();
    }
    if (!open && el?.open) el.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-label="Command palette"
      onClose={onClose}
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
      className="mx-auto mt-[12dvh] max-h-[min(60dvh,460px)] w-[calc(100vw-24px)] max-w-xl overflow-hidden rounded-lg border border-line-strong bg-raised p-0 shadow-pop backdrop:bg-overlay open:flex open:animate-rise"
    >
      {open && <PaletteBody close={onClose} showShortcuts={showShortcuts} />}
    </dialog>
  );
}
