'use client';

import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/cn';
import type { ShortcutId } from '@/lib/shortcuts';
import { Kbd } from './kbd';
import { Tip } from './tip';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-you text-on-you font-medium hover:bg-you/88',
  secondary: 'border border-line-strong bg-raised text-fg hover:bg-hover',
  ghost: 'text-muted hover:bg-hover hover:text-fg',
  danger: 'border border-fail/50 text-fail hover:bg-fail-wash',
};
const SIZES: Record<Size, string> = {
  sm: 'h-7 gap-1.5 px-2.5 text-xs',
  md: 'h-8 gap-2 px-3 text-sm',
  lg: 'h-10 gap-2.5 px-4 text-base',
};
export const buttonClass = (variant: Variant = 'secondary', size: Size = 'md', className?: string) =>
  cn(
    'inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap rounded-md transition-[transform,background-color,color] duration-100',
    'active:translate-y-px disabled:pointer-events-none disabled:opacity-50',
    VARIANTS[variant],
    SIZES[size],
    className,
  );

interface Extras {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
  shortcut?: ShortcutId;
}
export function Button({
  variant,
  size,
  icon,
  shortcut,
  pending = false,
  className,
  children,
  disabled,
  ...rest
}: ComponentProps<'button'> & Extras & { pending?: boolean }) {
  return (
    <button type="button" {...rest} disabled={disabled || pending} aria-busy={pending || undefined} className={buttonClass(variant, size, className)}>
      {icon}
      <span className={pending ? 'animate-blink' : undefined}>{children}</span>
      {shortcut && (
        <span className="hidden opacity-75 md:inline-flex">
          <Kbd id={shortcut} />
        </span>
      )}
    </button>
  );
}

export function ButtonLink({ variant, size, icon, shortcut, className, children, ...rest }: ComponentProps<typeof Link> & Extras) {
  return (
    <Link {...rest} className={buttonClass(variant, size, className)}>
      {icon}
      <span>{children}</span>
      {shortcut && (
        <span className="hidden opacity-75 md:inline-flex">
          <Kbd id={shortcut} />
        </span>
      )}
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
      <button
        type="button"
        aria-label={label}
        aria-pressed={active}
        {...rest}
        className={cn(
          'inline-flex shrink-0 items-center justify-center rounded-md transition-[transform,background-color,color] duration-100 hover:bg-hover hover:text-fg active:translate-y-px disabled:pointer-events-none disabled:opacity-40',
          active ? 'bg-hover text-fg' : 'text-muted',
          size === 'sm' ? 'size-6' : 'size-8',
          className,
        )}
      >
        {children}
      </button>
    </Tip>
  );
}
