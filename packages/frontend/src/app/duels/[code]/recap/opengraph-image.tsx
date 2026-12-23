import { ImageResponse } from 'next/og';
import { recapHeadline } from '@/features/duel/recap-text';
import { formatDelta, formatRating } from '@/lib/format';
import { OG, OG_SIZE } from '@/lib/og';
import { pisteCells, pisteTotal } from '@/lib/piste';
import { getRecap } from '@/lib/server-api';

export const alt = 'Result of a CodeDuel match';
export const size = OG_SIZE;
export const contentType = 'image/png';

export default async function Image({ params }: { params: Promise<{ code: string }> }) {
  const code = decodeURIComponent((await params).code).toUpperCase();
  const recap = await getRecap(code);
  const [a, b] = recap?.players ?? [];
  const h = recap ? recapHeadline(recap) : { title: `Duel ${code}`, reason: 'A live programming duel.' };
  const cells = pisteCells(pisteTotal(a?.total_tests, b?.total_tests), a?.best_passed ?? 0, b?.best_passed ?? 0, 30);
  const w = (1072 - (cells.length - 1) * 5) / cells.length;
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', background: OG.bg, color: OG.fg, padding: 64 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 26, color: OG.muted }}>
          <span>CodeDuel</span>
          <span>{code}</span>
        </div>
        <div style={{ display: 'flex', fontSize: 64, letterSpacing: -2, marginTop: 72, lineHeight: 1.05 }}>{h.title}</div>
        <div style={{ display: 'flex', fontSize: 30, color: OG.muted, marginTop: 18 }}>
          {recap?.problem ? `${recap.problem.title}. ` : ''}
          {h.reason}
        </div>
        <div style={{ display: 'flex', marginTop: 'auto', gap: 5 }}>
          {cells.map((c, i) => (
            <div
              key={i}
              style={{
                width: w,
                height: 74,
                background:
                  c.left && c.right ? `linear-gradient(135deg, ${OG.you} 0%, ${OG.you} 48%, ${OG.bg} 48%, ${OG.bg} 52%, ${OG.opp} 52%, ${OG.opp} 100%)` : c.left ? OG.you : c.right ? OG.opp : OG.cell,
              }}
            />
          ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 20, fontSize: 28 }}>
          {[a, b].map((p, i) =>
            p ? (
              <div key={p.id} style={{ display: 'flex', flexDirection: i ? 'row-reverse' : 'row', gap: 16 }}>
                <span style={{ color: i ? OG.opp : OG.you }}>{p.username}</span>
                <span style={{ color: OG.muted }}>
                  {formatRating(p.rating_after)}
                  {recap?.rated ? ` ${formatDelta(p.rating_change)}` : ''}
                </span>
              </div>
            ) : (
              <span key={i} />
            ),
          )}
        </div>
      </div>
    ),
    size,
  );
}
