'use client';

import { cloneElement, useId, useRef, useState, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import type { ShortcutId } from '@/lib/shortcuts';
import { Kbd } from './kbd';

/** Hint for a control that already has an accessible name. Rendered in a portal so panes never clip it. */
export function Tip({ label, shortcut, children }: { label: string; shortcut?: ShortcutId; children: ReactElement<{ 'aria-describedby'?: string }> }) {
  const id = useId();
  const [at, setAt] = useState<{ x: number; y: number; above: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = (el: Element | null, delay: number) => {
    clearTimeout(timer.current);
    if (!el) return;
    timer.current = setTimeout(() => {
      const r = el.getBoundingClientRect();
      const above = r.bottom + 44 > window.innerHeight;
      setAt({ x: Math.min(Math.max(r.left + r.width / 2, 80), window.innerWidth - 80), y: above ? r.top - 6 : r.bottom + 6, above });
    }, delay);
  };
  const hide = () => {
    clearTimeout(timer.current);
    setAt(null);
  };
  return (
    <>
      {/* No box of its own, so wrapping a control never changes a layout. */}
      <span
        className="contents"
        onPointerEnter={(e) => e.pointerType === 'mouse' && show(e.currentTarget.firstElementChild, 350)}
        onPointerLeave={hide}
        onFocus={(e) => e.target.matches(':focus-visible') && show(e.currentTarget.firstElementChild, 0)}
        onBlur={hide}
        onPointerDown={hide}
      >
        {cloneElement(children, { 'aria-describedby': at ? id : undefined })}
      </span>
      {at &&
        createPortal(
          <span
            id={id}
            role="tooltip"
            style={{ left: at.x, top: at.y, transform: `translate(-50%, ${at.above ? '-100%' : '0'})` }}
            className="pointer-events-none fixed z-50 flex items-center gap-2 whitespace-nowrap rounded-md border border-line-strong bg-raised px-2 py-1 text-xs text-fg shadow-pop"
          >
            {label}
            {shortcut && <Kbd id={shortcut} className="text-muted" />}
          </span>,
          document.body,
        )}
    </>
  );
}
