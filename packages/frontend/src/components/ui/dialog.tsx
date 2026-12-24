'use client';

import { X } from '@phosphor-icons/react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Button, IconButton } from './button';

/** Native modal dialog: the browser provides the focus trap, Escape, and inert background. */
export function Dialog({
  open,
  onClose,
  title,
  children,
  footer,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
      // The browser would start on Close. Content that is a choice starts on the current one.
      el.querySelector<HTMLElement>('[data-start]')?.focus();
    }
    if (!open && el.open) el.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
      data-wide={wide || undefined}
      className="dialog"
    >
      {open && (
        <div className="dialog-body">
          <header className="dialog-head">
            <h2 id={titleId} className="h2">
              {title}
            </h2>
            <IconButton label="Close" onClick={onClose}>
              <X size={18} weight="bold" aria-hidden />
            </IconButton>
          </header>
          <div className="dialog-main">{children}</div>
          {footer && <footer className="dialog-foot">{footer}</footer>}
        </div>
      )}
    </dialog>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  body,
  confirm,
  danger = false,
  pending = false,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  body: ReactNode;
  confirm: string;
  danger?: boolean;
  pending?: boolean;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} pending={pending}>
            {confirm}
          </Button>
        </>
      }
    >
      <div className="text-muted">{body}</div>
    </Dialog>
  );
}
