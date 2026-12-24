import type { Metadata } from 'next';
import { ButtonLink } from '@/components/ui/button';
import { Apart } from '@/features/landing/apart';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <div className="page adrift">
      {/* Four tests from one end, none between, four from the other. */}
      <Apart size="xl" total={12} left={4} right={4} />
      <h1 className="display-2">There is no page at this address</h1>
      <p className="lede">The link may be old or mistyped. If it was a duel, check the 6-letter code.</p>
      <div className="actions">
        <ButtonLink variant="primary" href="/problems">
          Browse problems
        </ButtonLink>
        <ButtonLink href="/duels">Go to the arena</ButtonLink>
      </div>
    </div>
  );
}
