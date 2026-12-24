'use client';

import { CaretLeft, CaretRight } from '@phosphor-icons/react';
import { formatCount } from '@/lib/format';
import { IconButton } from './button';

export function Pagination({ page, limit, total, onPage }: { page: number; limit: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / limit));
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pages" className="flex items-center justify-end gap-2 py-3 text-sm text-muted">
      <span className="num">
        {formatCount((page - 1) * limit + 1)}&ndash;{formatCount(Math.min(page * limit, total))} of {formatCount(total)}
      </span>
      <IconButton label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        <CaretLeft size={16} />
      </IconButton>
      <IconButton label="Next page" disabled={page >= pages} onClick={() => onPage(page + 1)}>
        <CaretRight size={16} />
      </IconButton>
    </nav>
  );
}
