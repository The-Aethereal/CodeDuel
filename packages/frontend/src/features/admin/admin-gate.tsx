'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState, SkeletonRows } from '@/components/ui/states';
import { cn } from '@/lib/cn';
import { useSession } from '@/lib/use-session';

const LINKS = [
  { href: '/admin', label: 'Overview' },
  { href: '/admin/problems', label: 'Problems' },
  { href: '/admin/users', label: 'Users' },
  { href: '/admin/integrity', label: 'Integrity' },
];

/** Convenience only. The API checks the role on every admin request. */
export function AdminGate({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { status, user } = useSession();
  if (status === 'loading') return <SkeletonRows className="page pt-16" />;
  if (user?.role !== 'admin') {
    return (
      <div className="page pt-6">
        <EmptyState
          title={user ? 'Your account is not an admin' : 'Sign in as an admin'}
          action={user ? <ButtonLink href="/">Go home</ButtonLink> : <ButtonLink href={`/login?next=${encodeURIComponent(path)}`}>Sign in</ButtonLink>}
        >
          {user ? 'Ask an existing admin to change your role.' : 'This area is for people who run the site.'}
        </EmptyState>
      </div>
    );
  }
  return (
    <>
      <nav aria-label="Admin" className="border-b border-line">
        <div className="page flex h-9 items-stretch gap-1 overflow-x-auto no-scrollbar">
          {LINKS.map((l) => {
            const current = l.href === '/admin' ? path === l.href : path.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={current ? 'page' : undefined}
                className={cn('relative flex items-center px-2.5 text-xs first:-ml-2.5', current ? 'text-fg after:absolute after:inset-x-2.5 after:bottom-0 after:h-px after:bg-you-mark' : 'text-muted hover:text-fg')}
              >
                {l.label}
              </Link>
            );
          })}
        </div>
      </nav>
      <div className="page flex-1">{children}</div>
    </>
  );
}
