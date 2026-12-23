'use client';

import { Button, ButtonLink } from '@/components/ui/button';

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error && 'digest' in error ? String(error.digest) : null;
  return (
    <div className="page pt-10" role="alert">
      <h1 className="text-lg font-semibold">This page crashed</h1>
      <p className="mt-1 max-w-[56ch] text-sm text-muted">Your code drafts are saved in this browser, so nothing you typed is lost. Try again; if it keeps happening, reload the page.</p>
      {digest && <p className="num mt-2 text-xs text-faint">Reference {digest}</p>}
      <div className="mt-4 flex gap-2">
        <Button variant="primary" onClick={() => retry()}>
          Try again
        </Button>
        <ButtonLink href="/">Go home</ButtonLink>
      </div>
    </div>
  );
}
