import type { Metadata } from 'next';
import { EmptyState } from '@/components/ui/states';
import { ButtonLink } from '@/components/ui/button';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <div className="page pt-10">
      <EmptyState
        className="px-0!"
        title="There is no page at this address"
        action={
          <div className="flex gap-2">
            <ButtonLink variant="primary" href="/problems">
              Browse problems
            </ButtonLink>
            <ButtonLink href="/duels">Go to the arena</ButtonLink>
          </div>
        }
      >
        The link may be old or mistyped. If it was a duel, check the 6-letter code.
      </EmptyState>
    </div>
  );
}
