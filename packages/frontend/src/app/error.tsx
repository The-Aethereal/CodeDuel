'use client';

import { Button, ButtonLink } from '@/components/ui/button';
import { Apart } from '@/features/landing/apart';

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error && 'digest' in error ? String(error.digest) : null;
  return (
    <div className="page adrift" role="alert">
      <Apart size="xl" total={12} left={7} />
      <h1 className="display-2">This page crashed</h1>
      <p className="lede">Your code drafts are saved in this browser, so nothing you typed is lost. Try again; if it keeps happening, reload the page.</p>
      {digest && <p className="num muted mt-3">Reference {digest}</p>}
      <div className="actions">
        <Button variant="primary" onClick={() => retry()}>
          Try again
        </Button>
        <ButtonLink href="/">Go home</ButtonLink>
      </div>
    </div>
  );
}
