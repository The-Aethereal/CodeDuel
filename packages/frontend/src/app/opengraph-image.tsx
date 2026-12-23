import { ImageResponse } from 'next/og';
import { OG, OG_SIZE } from '@/lib/og';
import { pisteCells } from '@/lib/piste';

export const alt = 'CodeDuel: live 1v1 programming duels';
export const size = OG_SIZE;
export const contentType = 'image/png';

export default function Image() {
  const cells = pisteCells(24, 17, 12);
  const w = (1072 - 23 * 5) / 24;
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', background: OG.bg, color: OG.fg, padding: 64 }}>
        <div style={{ display: 'flex', fontSize: 28, color: OG.muted }}>CodeDuel</div>
        <div style={{ display: 'flex', flexDirection: 'column', fontSize: 76, letterSpacing: -3, lineHeight: 1.05, marginTop: 60 }}>
          <span>One problem. Two people.</span>
          <span>First solve wins.</span>
        </div>
        <div style={{ display: 'flex', gap: 5, marginTop: 'auto' }}>
          {cells.map((c, i) => (
            <div
              key={i}
              style={{
                width: w,
                height: 84,
                background: c.left && c.right ? `linear-gradient(135deg, ${OG.you} 0%, ${OG.you} 48%, ${OG.bg} 48%, ${OG.bg} 52%, ${OG.opp} 52%, ${OG.opp} 100%)` : c.left ? OG.you : c.right ? OG.opp : OG.cell,
              }}
            />
          ))}
        </div>
      </div>
    ),
    size,
  );
}
