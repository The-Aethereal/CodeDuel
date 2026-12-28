'use client';

import Link from 'next/link';
import { useRef, type ComponentProps, type MouseEvent, type ReactNode } from 'react';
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

const DOUBLE_CLICK_MS = 500;

/**
 * Buttons with a `pending` state send something. The second half of a double click arrives before React
 * has disabled them and would send it twice, or press whatever took their place, so it is dropped.
 */
export function Button({ variant = 'secondary', size = 'md', icon, shortcut, pending, className, children, disabled, onClick, ...rest }: ComponentProps<'button'> & Extras & { pending?: boolean }) {
  const last = useRef(-Infinity);
  const once = (e: MouseEvent<HTMLButtonElement>) => {
    if (pending !== undefined && (e.detail > 1 || e.timeStamp - last.current < DOUBLE_CLICK_MS)) {
      e.preventDefault();
      return;
    }
    last.current = e.timeStamp;
    onClick?.(e);
  };
  return (
    <button type="button" {...rest} onClick={once} disabled={disabled || pending} aria-busy={pending || undefined} data-variant={variant} data-size={size} className={cn('btn', className)}>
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
