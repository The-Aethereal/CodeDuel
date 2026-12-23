'use client';

import { useId, type ComponentProps, type ReactNode } from 'react';
import { cn } from '@/lib/cn';


export function Field({
  label,
  hint,
  error,
  className,
  children,
}: {
  label: string;
  hint?: ReactNode;
  error?: string | undefined;
  className?: string;
  children: (props: { id: string; 'aria-invalid': boolean | undefined; 'aria-describedby': string | undefined }) => ReactNode;
}) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-xs font-medium text-muted">
        {label}
      </label>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': note ? `${id}-note` : undefined })}
      {note && (
        <p id={`${id}-note`} role={error ? 'alert' : undefined} className={cn('text-xs', error ? 'text-fail' : 'text-faint')}>
          {note}
        </p>
      )}
    </div>
  );
}

export const Input = ({ className, ...rest }: ComponentProps<'input'>) => <input {...rest} className={cn('control', className)} />;
export const Textarea = ({ className, ...rest }: ComponentProps<'textarea'>) => (
  <textarea {...rest} className={cn('control control-area', className)} />
);
export const Select = ({ className, ...rest }: ComponentProps<'select'>) => (
  <select {...rest} className={cn('control control-select', className)} style={CHEVRON} />
);
const CHEVRON = {
  backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='none' stroke='%237f8c94' stroke-width='1.3'%3E%3Cpath d='m5 6.5 3 3 3-3'/%3E%3C/svg%3E")`,
};

export function Switch({ checked, onChange, label, hint, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string; disabled?: boolean }) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4">
      <label htmlFor={id} className="min-w-0 cursor-pointer">
        <span className="block text-sm">{label}</span>
        {hint && <span className="block text-xs text-faint">{hint}</span>}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative mt-0.5 h-[18px] w-8 shrink-0 rounded-full border transition-colors disabled:opacity-50',
          checked ? 'border-you-mark bg-you-mark' : 'border-control bg-panel',
        )}
      >
        <span
          className={cn(
            'absolute left-0.5 top-1/2 size-3 -translate-y-1/2 rounded-full transition-transform duration-150',
            checked ? 'translate-x-[13px] bg-panel' : 'bg-control',
          )}
        />
      </button>
    </div>
  );
}

export interface Option<T extends string> {
  value: T;
  label: string;
}
/** Radio group drawn as one strip. Native inputs keep arrow keys and form semantics. */
export function Segmented<T extends string>({
  label,
  value,
  onChange,
  options,
  hideLabel = false,
  className,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: readonly Option<T>[];
  hideLabel?: boolean;
  className?: string;
}) {
  const name = useId();
  return (
    <fieldset className={cn('min-w-0', className)}>
      <legend className={hideLabel ? 'sr-only' : 'mb-1.5 text-xs font-medium text-muted'}>{label}</legend>
      <div className="inline-flex h-8 max-w-full items-stretch overflow-x-auto rounded-md border border-line-strong bg-panel p-0.5 no-scrollbar">
        {options.map((o) => (
          <label
            key={o.value}
            className={cn(
              'flex cursor-pointer items-center whitespace-nowrap rounded-sm px-2.5 text-xs transition-colors has-focus-visible:outline-2 has-focus-visible:outline-you-mark',
              o.value === value ? 'bg-hover text-fg' : 'text-muted hover:text-fg',
            )}
          >
            <input type="radio" name={name} value={o.value} checked={o.value === value} onChange={() => onChange(o.value)} className="sr-only" />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
