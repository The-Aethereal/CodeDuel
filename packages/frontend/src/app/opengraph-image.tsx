import { ImageResponse } from 'next/og';
import { OG, OG_SIZE } from '@/lib/og';
import { pisteCells } from '@/lib/piste';

export const alt = 'CodeDuel: live 1v1 programming duels';
export const size = OG_SIZE;
export const contentType = 'image/png';

const PAD = 56;
const GAP = 4;
const TOTAL = 24;
const LEFT = 15;
const RIGHT = 12;
const CELL = (OG_SIZE.width - 2 * PAD - (TOTAL - 1) * GAP) / TOTAL;
const edge = (n: number) => PAD + n * (CELL + GAP) - GAP;

/** The same épée as on the page, as outlines, its tip on the edge of the last test passed. */
function Blade({ side, tip }: { side: 'you' | 'opp'; tip: number }) {
  const ink = side === 'you' ? OG.you : OG.opp;
  const w = 560;
  return (
    <svg
      width={w}
      height={(w * 124) / 640}
      viewBox="0 0 640 124"
      fill="none"
      stroke={ink}
      strokeWidth="2.6"
      style={{ position: 'absolute', top: 330, left: side === 'you' ? tip - w : tip, transform: side === 'you' ? 'rotate(2.6deg)' : 'scaleX(-1) rotate(2.6deg)' }}
    >
      <path d="M150 57.2 630 60.9V63.1L150 66.8Z" fill={ink} />
      <path d="M126 53C98 49 62 50 26 56V68C62 71 98 72 126 69ZM40 55v13M52 53.5v15.5M64 52.5v17.5M76 52v18.5M88 51.5v19M100 51.5v19M112 52v18M26 53H13C5 55 3 59 3 62S5 69 13 71H26" />
      <path d="M122 16C150 20 168 39 168 62S150 104 122 108C130 92 133 78 133 62S130 32 122 16Z" fill={OG.panel} />
    </svg>
  );
}

export default function Image() {
  const cells = pisteCells(TOTAL, LEFT, RIGHT);
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', background: OG.bg, color: OG.fg, padding: PAD }}>
        <div style={{ display: 'flex', flexDirection: 'column', fontSize: 92, letterSpacing: -4, lineHeight: 0.98 }}>
          <span>One problem. Two people.</span>
          <span>First solve wins.</span>
        </div>
        <Blade side="opp" tip={OG_SIZE.width - edge(RIGHT)} />
        <Blade side="you" tip={edge(LEFT)} />
        <div style={{ display: 'flex', gap: GAP, marginTop: 'auto' }}>
          {cells.map((c, i) => (
            <div
              key={i}
              style={{
                width: CELL,
                height: 92,
                background: c.left && c.right ? `linear-gradient(135deg, ${OG.you} 0%, ${OG.you} 49%, ${OG.bg} 49%, ${OG.bg} 51%, ${OG.opp} 51%, ${OG.opp} 100%)` : c.left ? OG.you : c.right ? OG.opp : OG.cell,
              }}
            />
          ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 26, color: OG.muted, marginTop: 22 }}>
          <span>CodeDuel</span>
          <span>Live 1v1 programming duels</span>
        </div>
      </div>
    ),
    size,
  );
}
