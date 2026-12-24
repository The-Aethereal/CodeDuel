'use client';

import { House, ListBullets, MagnifyingGlass, Medal, Palette, Sword, WifiSlash } from '@phosphor-icons/react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useConnection, useSession } from '@/lib/use-session';
import { ActivityIndicator } from './activity-bar';
import { Wordmark } from './logo';
import { ButtonLink, IconButton } from './ui/button';
import { Kbd } from './ui/kbd';
import { Tip } from './ui/tip';
import { UserMenu } from './user-menu';

const LINKS = [
  { href: '/problems', label: 'Problems', short: 'Problems', shortcut: 'goProblems', icon: ListBullets },
  { href: '/duels', label: 'Arena', short: 'Arena', shortcut: 'goDuels', icon: Sword },
  { href: '/leaderboard', label: 'Leaderboard', short: 'Ladder', shortcut: 'goLeaderboard', icon: Medal },
] as const;
const isCurrent = (path: string, href: string) => (href === '/' ? path === '/' : path === href || path.startsWith(`${href}/`));

export function TopBar({ openPalette, openThemes }: { openPalette: () => void; openThemes: () => void }) {
  const path = usePathname();
  const session = useSession();
  const connection = useConnection();
  const links = session.user?.role === 'admin' ? [...LINKS, { href: '/admin', label: 'Admin', shortcut: 'goAdmin' } as const] : LINKS;
  return (
    <header className="topbar">
      <Link href="/" aria-label="CodeDuel home" className="home-link">
        <Wordmark />
      </Link>
      <nav aria-label="Main">
        {links.map((l) => (
          <Tip key={l.href} label={`Go to ${l.label.toLowerCase()}`} shortcut={l.shortcut}>
            <Link href={l.href} prefetch aria-current={isCurrent(path, l.href) ? 'page' : undefined}>
              {l.label}
            </Link>
          </Tip>
        ))}
      </nav>
      <div className="topbar-end">
        {connection === 'offline' && (
          <span role="status" className="flex items-center gap-1.5 text-sm text-muted">
            <WifiSlash size={16} aria-hidden />
            <span className="max-sm:sr-only">Reconnecting</span>
          </span>
        )}
        <ActivityIndicator />
        <button type="button" onClick={openPalette} className="search" aria-label="Search or jump to">
          <MagnifyingGlass size={16} aria-hidden />
          <span>Search or jump to</span>
          <Kbd id="palette" />
        </button>
        <IconButton label="Choose a theme" shortcut="theme" onClick={openThemes}>
          <Palette size={18} />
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
            <ButtonLink href="/signup" size="sm" className="max-sm:hidden">
              Create account
            </ButtonLink>
          </>
        )}
      </div>
    </header>
  );
}

/** The main sections within reach of a thumb. Left out where a screen needs its whole height. */
export function Dock() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="dock">
      {[{ href: '/', short: 'Home', icon: House } as const, ...LINKS].map(({ href, short, icon: Icon }) => (
        <Link key={href} href={href} aria-current={isCurrent(path, href) ? 'page' : undefined}>
          <Icon size={20} aria-hidden />
          {short}
        </Link>
      ))}
    </nav>
  );
}
