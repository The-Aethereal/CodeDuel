'use client';

import {
  Bug,
  ChartBar,
  Code,
  Command as CommandIcon,
  GearSix,
  House,
  Keyboard,
  ListChecks,
  Palette,
  ShieldCheck,
  SignIn,
  SignOut,
  Sword,
  Target,
  UserCircle,
} from '@phosphor-icons/react';
import { Command } from 'cmdk';
import { useRouter } from 'next/navigation';
import {
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { roomCodeSchema } from '@codeduel/shared';
import { setTheme, useTheme } from '@/lib/preferences';
import { THEME_IDS, THEMES } from '@/lib/themes';
import { useDaily, useLogout, useProblems } from '@/lib/queries';
import { useSession } from '@/lib/use-session';
import type { ShortcutId } from '@/lib/shortcuts';
import { Kbd } from './ui/kbd';
import { DifficultyLabel } from './verdict';

function Item({
  onSelect,
  icon,
  children,
  shortcut,
  value,
  aside,
}: {
  onSelect: () => void;
  icon: ReactNode;
  children: ReactNode;
  shortcut?: ShortcutId;
  value: string;
  aside?: ReactNode;
}) {
  return (
    <Command.Item value={value} onSelect={onSelect} className="menu-item">
      {icon}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {aside}
      {shortcut && <Kbd id={shortcut} />}
    </Command.Item>
  );
}

function PaletteBody({
  close,
  showShortcuts,
  showThemes,
}: {
  close: () => void;
  showShortcuts: () => void;
  showThemes: () => void;
}) {
  const router = useRouter();
  const { user } = useSession();
  const logout = useLogout();
  const { theme } = useTheme();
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
      if (!moved.current)
        setSelected(
          listRef.current?.querySelector('[cmdk-item]')?.getAttribute('data-value') ?? '',
        );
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
  const problemRows = problems.data && problems.data.items.length > 0 && (
    <Command.Group heading="Problems">
      {problems.data.items.map((p) => (
        <Item
          key={p.id}
          // The server already filtered by `term`; including it stops cmdk from filtering again.
          value={`${p.title} ${p.slug} ${term}`}
          icon={<Code size={18} aria-hidden />}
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
      <div className="dialog-search">
        <CommandIcon size={18} className="text-muted" aria-hidden />
        <Command.Input
          autoFocus
          value={search}
          onValueChange={(v) => {
            moved.current = false;
            setSearch(v);
          }}
          placeholder="Search problems, pages and actions, or enter a room code"
        />
      </div>
      <Command.List
        ref={listRef}
        className="relative min-h-0 flex-1 overflow-y-auto p-2"
      >
        <Command.Empty className="px-2.5 py-6 text-sm text-muted">
          {problems.isFetching
            ? 'Searching problems'
            : `Nothing matches "${search}". Try part of a problem title.`}
        </Command.Empty>
        {isCode && (
          <Command.Group heading="Room" forceMount>
            <Item
              value={`${term} room`}
              icon={<Sword size={18} aria-hidden />}
              onSelect={go(`/duels/${code.data}`)}
            >
              Open duel room <span className="num text-fg">{code.data}</span>
            </Item>
          </Command.Group>
        )}
        {term !== '' && problemRows}
        <Command.Group heading="Go to">
          <Item value="home" shortcut="goHome" icon={<House size={18} aria-hidden />} onSelect={go('/')}>
            Home
          </Item>
          <Item
            value="problems"
            shortcut="goProblems"
            icon={<ListChecks size={18} aria-hidden />}
            onSelect={go('/problems')}
          >
            Problems
          </Item>
          <Item
            value="arena duels ranked casual queue lobby"
            shortcut="goDuels"
            icon={<Sword size={18} aria-hidden />}
            onSelect={go('/duels')}
          >
            Arena
          </Item>
          <Item
            value="bug sprint debug counterexample practice warm up"
            shortcut="goSprint"
            icon={<Bug size={18} aria-hidden />}
            onSelect={go('/sprint')}
          >
            Bug Sprint
          </Item>
          <Item
            value="leaderboard ladder season"
            shortcut="goLeaderboard"
            icon={<ChartBar size={18} aria-hidden />}
            onSelect={go('/leaderboard')}
          >
            Leaderboard
          </Item>
          {daily.data && (
            <Item
              value={`daily challenge ${daily.data.problem.title}`}
              icon={<Target size={18} aria-hidden />}
              onSelect={go(`/problems/${daily.data.problem.slug}`)}
            >
              Daily challenge: {daily.data.problem.title}
            </Item>
          )}
          {user && (
            <Item
              value="your profile"
              shortcut="goProfile"
              icon={<UserCircle size={18} aria-hidden />}
              onSelect={go(`/u/${user.username}`)}
            >
              Your profile
            </Item>
          )}
          <Item
            value="settings preferences editor"
            shortcut="goSettings"
            icon={<GearSix size={18} aria-hidden />}
            onSelect={go('/settings')}
          >
            Settings
          </Item>
          {user?.role === 'admin' && (
            <Item
              value="admin"
              shortcut="goAdmin"
              icon={<ShieldCheck size={18} aria-hidden />}
              onSelect={go('/admin')}
            >
              Admin
            </Item>
          )}
        </Command.Group>
        {term === '' && problemRows}
        <Command.Group heading="Actions">
          <Item
            value="choose a theme appearance dark light"
            shortcut="theme"
            icon={<Palette size={18} aria-hidden />}
            onSelect={act(showThemes)}
          >
            Choose a theme
          </Item>
          {/* Only once someone types: six rows nobody asked for would push everything else away. */}
          {term !== '' &&
            THEME_IDS.filter((id) => id !== theme).map((id) => (
              <Item
                key={id}
                value={`theme ${THEMES[id].name} ${THEMES[id].mode}`}
                icon={<Palette size={18} aria-hidden />}
                onSelect={act(() => setTheme(id))}
              >
                Use the {THEMES[id].name} theme
              </Item>
            ))}
          <Item
            value="keyboard shortcuts help"
            shortcut="help"
            icon={<Keyboard size={18} aria-hidden />}
            onSelect={act(showShortcuts)}
          >
            Keyboard shortcuts
          </Item>
          {user ? (
            <Item
              value="sign out log out"
              icon={<SignOut size={18} aria-hidden />}
              onSelect={act(() => logout.mutate(false))}
            >
              Sign out
            </Item>
          ) : (
            <Item value="sign in log in" icon={<SignIn size={18} aria-hidden />} onSelect={go('/login')}>
              Sign in
            </Item>
          )}
        </Command.Group>
      </Command.List>
    </Command>
  );
}

export function CommandPalette({
  open,
  onClose,
  showShortcuts,
  showThemes,
}: {
  open: boolean;
  onClose: () => void;
  showShortcuts: () => void;
  showThemes: () => void;
}) {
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
      className="dialog palette"
    >
      {open && (
        <PaletteBody close={onClose} showShortcuts={showShortcuts} showThemes={showThemes} />
      )}
    </dialog>
  );
}
