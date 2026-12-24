import type { CSSProperties } from 'react';
import { EPEE_ART } from './epee-art';

const art = { __html: EPEE_ART };

/**
 * One épée whose tip stands exactly on the edge of the last test passed, so the picture is the score.
 * `reach` is the share of tests passed.
 */
export function Epee({ side, reach }: { side: 'you' | 'opp'; reach: number }) {
  return (
    <div aria-hidden className="epee-track" data-side={side} style={{ '--reach': reach } as CSSProperties}>
      <svg className="epee" viewBox="0 0 640 124" dangerouslySetInnerHTML={art} />
    </div>
  );
}
