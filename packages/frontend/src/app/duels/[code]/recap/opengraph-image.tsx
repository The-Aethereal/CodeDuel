import { ImageResponse } from 'next/og';
import { recapHeadline } from '@/features/duel/recap-text';
import { formatDate, formatDelta, formatRating } from '@/lib/format';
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
  const w = (1072 - 48 - (cells.length - 1) * 4) / cells.length;
  // The opponent's cells are hatched, as in the app, so the sides differ without colour as well.
  const hatch = `repeating-linear-gradient(135deg, ${OG.opp} 0px, ${OG.opp} 7px, #4d6074 7px, #4d6074 11px)`;
  const fill = (c: (typeof cells)[number]) =>
    c.left && c.right ? `linear-gradient(135deg, ${OG.you} 0%, ${OG.you} 48%, ${OG.panel} 48%, ${OG.panel} 52%, ${OG.opp} 52%, ${OG.opp} 100%)` : c.left ? OG.you : c.right ? hatch : OG.cell;
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', background: OG.bg, color: OG.fg, padding: 64 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 28, color: OG.muted }}>
          <span style={{ color: OG.fg }}>CodeDuel</span>
          <span>{code}</span>
        </div>
        <div style={{ display: 'flex', fontSize: h.title.length > 34 ? 52 : 68, letterSpacing: -2.5, marginTop: 52, lineHeight: 1.05 }}>{h.title}</div>
        <div style={{ display: 'flex', fontSize: 30, color: OG.muted, marginTop: 18 }}>
          {recap?.problem ? `${recap.problem.title}. ` : ''}
          {h.reason}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', marginTop: 'auto', padding: 24, background: OG.panel, border: `1px solid ${OG.line}` }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 18 }}>
            {[a, b].map((p, i) =>
              p ? (
                <div key={p.id} style={{ display: 'flex', flexDirection: i ? 'row-reverse' : 'row', alignItems: 'flex-end', gap: 18 }}>
                  <span style={{ fontSize: 64, lineHeight: 0.9, color: i ? OG.oppInk : OG.you }}>{p.best_passed}</span>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: i ? 'flex-end' : 'flex-start', fontSize: 26, lineHeight: 1.2 }}>
                    <span>{p.username}</span>
                    <span style={{ color: OG.muted }}>
                      {p.ghost ? `recorded ${formatDate(p.ghost.recorded_at)}, ` : ''}
                      {formatRating(p.rating_after)}
                      {recap?.rated ? ` ${formatDelta(p.rating_change)}` : ''}
                    </span>
                  </div>
                </div>
              ) : (
                <span key={i} />
              ),
            )}
          </div>
          <div style={{ display: 'flex', gap: 4 }}>
            {cells.map((c, i) => (
              <div key={i} style={{ width: w, height: 66, background: fill(c) }} />
            ))}
          </div>
        </div>
      </div>
    ),
    size,
  );
}
