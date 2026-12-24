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
  const item = 'menu-item';
  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="account"
      >
        <TierMark rating={user.rating} />
        <span className="name">{user.username}</span>
        <span className="num">{formatRating(user.rating)}</span>
        <CaretDown size={12} aria-hidden />
      </button>
      {open && (
        <div role="menu" className="menu" onClick={() => setOpen(false)}>
          <Link role="menuitem" className={item} href={`/u/${user.username}`}>
            <UserCircle size={18} aria-hidden /> Your profile
          </Link>
          <Link role="menuitem" className={item} href="/settings">
            <GearSix size={18} aria-hidden /> Settings
          </Link>
          {user.role === 'admin' && (
            <Link role="menuitem" className={item} href="/admin">
              <ShieldCheck size={18} aria-hidden /> Admin
            </Link>
          )}
          <hr />
          <button
            role="menuitem"
            type="button"
            className={item}
            onClick={() => {
              logout.mutate(false);
              router.push('/');
            }}
          >
            <SignOut size={18} aria-hidden /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}
