'use client';

import { useId, type ComponentProps, type CSSProperties, type ReactNode } from 'react';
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
    <div className={cn('field', className)}>
      <label htmlFor={id} className="label">
        {label}
      </label>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': note ? `${id}-note` : undefined })}
      {note && (
        <p id={`${id}-note`} role={error ? 'alert' : undefined} className={error ? 'error' : 'hint'}>
          {note}
        </p>
      )}
    </div>
  );
}

export const Input = ({ className, ...rest }: ComponentProps<'input'>) => <input {...rest} className={cn('input', className)} />;
export const Textarea = ({ className, ...rest }: ComponentProps<'textarea'>) => (
  <textarea {...rest} className={cn('input input-area', className)} />
);
export const Select = ({ className, ...rest }: ComponentProps<'select'>) => (
  <select {...rest} className={cn('input input-select', className)} />
);

export function Switch({ checked, onChange, label, hint, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string; disabled?: boolean }) {
  const id = useId();
  return (
    <div className="switch-row">
      <label htmlFor={id} className="min-w-0">
        <span className="switch-label">{label}</span>
        {hint && <span className="hint">{hint}</span>}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="switch"
      >
        <i aria-hidden />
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
    <fieldset className={cn('field', className)}>
      <legend className={hideLabel ? 'sr-only' : 'label'}>{label}</legend>
      <div className="seg" style={{ '--n': options.length, '--i': options.findIndex((o) => o.value === value) } as CSSProperties}>
        <i className="seg-thumb" aria-hidden />
        {options.map((o) => (
          <label key={o.value} data-on={o.value === value || undefined}>
            <input type="radio" name={name} value={o.value} checked={o.value === value} onChange={() => onChange(o.value)} />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
