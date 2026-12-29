'use client';

import Link from 'next/link';
import { ButtonLink } from '@/components/ui/button';
import { useSession } from '@/lib/use-session';

/** What to click first depends on who you are. Until that is known, everyone is a visitor. */
export function HeroSide() {
  const { user } = useSession();
  if (user) {
    return (
      <div className="hero-side">
        <p className="lede">Two people get the same problem. The first correct program wins. If nobody is around, you race a recording of a real player, or the clock.</p>
        <div className="actions">
          <ButtonLink href="/duels" variant="primary" size="lg">
            Find an opponent
          </ButtonLink>
          <ButtonLink href="/problems" size="lg">
            Practise alone
          </ButtonLink>
        </div>
        <p className="hero-aside">
          <Link href="/sprint">Play Bug Sprint</Link> Five quick puzzles.
        </p>
      </div>
    );
  }
  return (
    <div className="hero-side">
      <p className="lede">CodeDuel is a live programming duel. Two people get the same problem, and the first correct program wins. If nobody is around, you race a recording of a real player, or the clock.</p>
      <div className="actions">
        <ButtonLink href="/sprint" variant="primary" size="lg">
          Try five puzzles
        </ButtonLink>
        <ButtonLink href="/signup" size="lg">
          Create an account
        </ButtonLink>
      </div>
      <p className="hero-aside">The puzzles take two minutes, no account needed. An account is free: solve one easy problem, then play your first duel.</p>
    </div>
  );
}
