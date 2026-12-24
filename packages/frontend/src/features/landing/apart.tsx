import { Epee } from '@/components/epee';
import { Piste } from '@/components/piste';

/**
 * Blades that do not meet. They stand where a page has nothing to show: on guard over an unlit strip
 * while no duel runs, two that never touch for an address that leads nowhere, one that stopped short
 * for a crash. Decoration only, so the words beside it must say everything.
 */
export function Apart({ total, left, right = 0, size = 'lg', resting = false }: { total: number; left: number; right?: number; size?: 'lg' | 'xl'; resting?: boolean }) {
  return (
    <div aria-hidden className="apart engagement">
      <div className="lane">
        <Epee side="you" reach={left / total} />
        {right > 0 && <Epee side="opp" reach={right / total} />}
      </div>
      <Piste size={size} total={total} left={resting ? 0 : left} right={resting ? 0 : right} />
    </div>
  );
}
