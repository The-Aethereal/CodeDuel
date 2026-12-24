'use client';

import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/cn';
import type { ShortcutId } from '@/lib/shortcuts';
import { Kbd } from './kbd';
import { Tip } from './tip';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';
interface Extras {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
  shortcut?: ShortcutId;
}

/** The face moves and the outer box does not, so a key that travels never slips from under the pointer. */
const Face = ({ icon, shortcut, children }: Pick<Extras, 'icon' | 'shortcut'> & { children: ReactNode }) => (
  <span className="btn-face">
    {icon}
    <span className="btn-label">{children}</span>
    {shortcut && <Kbd id={shortcut} />}
  </span>
);

export function Button({ variant = 'secondary', size = 'md', icon, shortcut, pending = false, className, children, disabled, ...rest }: ComponentProps<'button'> & Extras & { pending?: boolean }) {
  return (
    <button type="button" {...rest} disabled={disabled || pending} aria-busy={pending || undefined} data-variant={variant} data-size={size} className={cn('btn', className)}>
      <Face icon={icon} shortcut={shortcut}>
        {children}
      </Face>
    </button>
  );
}

export function ButtonLink({ variant = 'secondary', size = 'md', icon, shortcut, className, children, ...rest }: ComponentProps<typeof Link> & Extras) {
  return (
    <Link {...rest} data-variant={variant} data-size={size} className={cn('btn', className)}>
      <Face icon={icon} shortcut={shortcut}>
        {children}
      </Face>
    </Link>
  );
}

export function IconButton({
  label,
  shortcut,
  size = 'md',
  active,
  className,
  children,
  ...rest
}: Omit<ComponentProps<'button'>, 'aria-label' | 'size'> & { label: string; shortcut?: ShortcutId; size?: 'sm' | 'md'; active?: boolean }) {
  return (
    <Tip label={label} shortcut={shortcut}>
      <button type="button" aria-label={label} aria-pressed={active} {...rest} data-size={size} className={cn('icon-btn', className)}>
        {children}
      </button>
    </Tip>
  );
}
