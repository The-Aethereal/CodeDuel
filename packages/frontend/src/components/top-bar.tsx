'use client';

import { List, MagnifyingGlass, WifiSlash, X } from '@phosphor-icons/react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { cn } from '@/lib/cn';
import { useConnection, useSession } from '@/lib/use-session';
import { ActivityIndicator } from './activity-bar';
import { Wordmark } from './logo';
import { ButtonLink, IconButton } from './ui/button';
import { Kbd } from './ui/kbd';
import { Tip } from './ui/tip';
import { UserMenu } from './user-menu';

const LINKS = [
  { href: '/problems', label: 'Problems', shortcut: 'goProblems' },
  { href: '/duels', label: 'Arena', shortcut: 'goDuels' },
  { href: '/leaderboard', label: 'Leaderboard', shortcut: 'goLeaderboard' },
] as const;

export function TopBar({ openPalette }: { openPalette: () => void }) {
  const path = usePathname();
  const session = useSession();
  const connection = useConnection();
  // Remembering which page the menu was opened on closes it after navigation without an effect.
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const menu = menuPath === path;
  const links = session.user?.role === 'admin' ? [...LINKS, { href: '/admin', label: 'Admin', shortcut: 'goAdmin' } as const] : LINKS;
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg">
      <div className="flex h-11 items-center gap-1 px-3 sm:px-4">
        <Link href="/" aria-label="CodeDuel home" className="mr-2 rounded-md px-1 py-1 sm:mr-4">
          <Wordmark />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-0.5 md:flex">
          {links.map((l) => {
            const current = path === l.href || path.startsWith(`${l.href}/`);
            return (
              <Tip key={l.href} label={`Go to ${l.label.toLowerCase()}`} shortcut={l.shortcut}>
                <Link
                  href={l.href}
                  prefetch
                  aria-current={current ? 'page' : undefined}
                  className={cn('flex h-7 items-center rounded-md px-2.5 text-sm transition-colors', current ? 'bg-hover text-fg' : 'text-muted hover:text-fg')}
                >
                  {l.label}
                </Link>
              </Tip>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-1.5">
          {connection === 'offline' && (
            <span role="status" className="flex items-center gap-1.5 text-xs text-muted">
              <WifiSlash size={14} />
              <span className="hidden sm:inline">Reconnecting</span>
            </span>
          )}
          <ActivityIndicator />
          <button
            type="button"
            onClick={openPalette}
            className="hidden h-7 items-center gap-2 rounded-md border border-line-strong bg-panel px-2 text-xs text-muted transition-colors hover:text-fg sm:flex"
          >
            <MagnifyingGlass size={13} />
            <span className="hidden lg:inline">Search or jump to</span>
            <Kbd id="palette" className="text-faint" />
          </button>
          <IconButton label="Search" onClick={openPalette} className="sm:hidden">
            <MagnifyingGlass size={16} />
          </IconButton>
          {session.status === 'authenticated' ? (
            <UserMenu user={session.user} />
          ) : session.status === 'loading' ? (
            <div aria-hidden className="skeleton h-5 w-24" />
          ) : (
            <>
              <ButtonLink href={path === '/' || path === '/signup' ? '/login' : `/login?next=${encodeURIComponent(path)}`} variant="ghost" size="sm">
                Sign in
              </ButtonLink>
              <ButtonLink href="/signup" variant="secondary" size="sm" className="max-sm:hidden">
                Create account
              </ButtonLink>
            </>
          )}
          <IconButton label={menu ? 'Close menu' : 'Open menu'} aria-expanded={menu} onClick={() => setMenuPath(menu ? null : path)} className="md:hidden">
            {menu ? <X size={16} /> : <List size={16} />}
          </IconButton>
        </div>
      </div>
      {menu && (
        <nav aria-label="Main" className="grid border-t border-line p-2 md:hidden">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="flex h-10 items-center rounded-md px-3 text-base text-muted hover:bg-hover hover:text-fg">
              {l.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
