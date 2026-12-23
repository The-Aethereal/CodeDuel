'use client';

import { CaretDown, GearSix, ShieldCheck, SignOut, UserCircle } from '@phosphor-icons/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useLogout } from '@/lib/queries';
import type { SessionUser } from '@codeduel/shared';
import { TierMark } from './player';
import { formatRating } from '@/lib/format';

export function UserMenu({ user }: { user: SessionUser }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const logout = useLogout();
  const router = useRouter();
  useEffect(() => {
    if (!open) return;
    const items = () => [...(root.current?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? [])];
    items()[0]?.focus();
    const onDown = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        root.current?.querySelector('button')?.focus();
      }
      const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const list = items();
      list[(list.indexOf(document.activeElement as HTMLElement) + step + list.length) % list.length]?.focus();
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  const item = 'flex h-8 w-full items-center gap-2.5 rounded-sm px-2 text-sm text-muted hover:bg-hover hover:text-fg focus:bg-hover focus:text-fg focus:outline-none';
  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex h-8 items-center gap-2 rounded-md px-2 text-sm hover:bg-hover"
      >
        <TierMark rating={user.rating} className="text-muted" />
        <span className="max-w-28 truncate font-medium">{user.username}</span>
        <span className="num hidden text-xs text-muted sm:inline">{formatRating(user.rating)}</span>
        <CaretDown size={12} className="text-faint" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-40 mt-1 w-52 animate-rise rounded-md border border-line-strong bg-raised p-1 shadow-pop" onClick={() => setOpen(false)}>
          <Link role="menuitem" className={item} href={`/u/${user.username}`}>
            <UserCircle size={16} /> Your profile
          </Link>
          <Link role="menuitem" className={item} href="/settings">
            <GearSix size={16} /> Settings
          </Link>
          {user.role === 'admin' && (
            <Link role="menuitem" className={item} href="/admin">
              <ShieldCheck size={16} /> Admin
            </Link>
          )}
          <div className="my-1 border-t border-line" />
          <button
            role="menuitem"
            type="button"
            className={item}
            onClick={() => {
              logout.mutate(false);
              router.push('/');
            }}
          >
            <SignOut size={16} /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}
