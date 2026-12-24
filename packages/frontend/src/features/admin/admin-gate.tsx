'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState, SkeletonRows } from '@/components/ui/states';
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
  if (status === 'loading') return <SkeletonRows className="page" />;
  if (user?.role !== 'admin') {
    return (
      <div className="page">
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
    <div className="page desk">
      <nav aria-label="Admin" className="desk-nav">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} aria-current={(l.href === '/admin' ? path === l.href : path.startsWith(l.href)) ? 'page' : undefined}>
            {l.label}
          </Link>
        ))}
      </nav>
      <div className="desk-main">{children}</div>
    </div>
  );
}
