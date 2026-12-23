import { prisma } from '@codeduel/database';
import type { IntegrityKind, IntegrityReport, Page } from '@codeduel/shared';

export interface Signal { kind: IntegrityKind; count: number; total: number }

/**
 * How strongly a duel suggests a look at its replay, 0 to 100. Every input has innocent explanations
 * (pasting one's own template, a phone call), so this orders a review list and nothing else. Weights:
 *
 *   up to 50  largest paste as a share of the final solution, counted from 20 % upwards
 *   up to 20  time spent away from the tab as a share of the duel, full marks from one third
 *   up to 10  how often the tab lost focus beyond the first three times, 1 point each
 *   15        the duel was open in several tabs
 *   up to  5  leaving fullscreen, 1 point each
 */
export function attentionScore(signals: Signal[], largestPasteRatio: number | null, durationMs: number): number {
  const of = (kind: IntegrityKind) => signals.find((s) => s.kind === kind) ?? { count: 0, total: 0 };
  const blur = of('blur');
  const paste = Math.max(0, ((largestPasteRatio ?? 0) - 0.2) / 0.8) * 50;
  const away = durationMs > 0 ? Math.min(1, (blur.total / durationMs) * 3) * 20 : 0;
  const switching = Math.min(10, Math.max(0, blur.count - 3));
  const tabs = of('multi_tab').count > 0 ? 15 : 0;
  const fullscreen = Math.min(5, of('fullscreen_exit').count);
  return Math.min(100, Math.round(paste + away + switching + tabs + fullscreen));
}

interface Row {
  room_id: string; user_id: string; username: string; code: string; rated: boolean; winner_id: string | null;
  started_at: Date | null; ended_at: Date | null; created_at: Date; largest_paste: number | null; solution_length: number | null;
}

/** One report per player and duel with any signal, newest duel first. */
export async function integrityReports(page: number, limit: number): Promise<Page<IntegrityReport>> {
  const [rows, [count]] = await Promise.all([
    prisma.$queryRaw<Row[]>`
      SELECT i.room_id, i.user_id, u.username, r.code, r.rated, r.winner_id, r.started_at, r.ended_at, r.created_at, i.largest_paste,
        (SELECT char_length(s.source_code) FROM "Submission" s WHERE s.room_id = i.room_id AND s.user_id = i.user_id
          ORDER BY (s.status = 'accepted') DESC, s.submitted_at DESC LIMIT 1) AS solution_length
      FROM (SELECT room_id, user_id, max(amount) FILTER (WHERE kind = 'paste') AS largest_paste FROM integrity_signals GROUP BY 1, 2) i
      JOIN duel_rooms r ON r.id = i.room_id JOIN "User" u ON u.id = i.user_id
      ORDER BY COALESCE(r.started_at, r.created_at) DESC, i.room_id, i.user_id LIMIT ${limit} OFFSET ${(page - 1) * limit}`,
    prisma.$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n FROM (SELECT DISTINCT room_id, user_id FROM integrity_signals) t`,
  ]);
  const totals = await prisma.integritySignal.groupBy({
    by: ['room_id', 'user_id', 'kind'], where: { room_id: { in: rows.map((r) => r.room_id) } }, _count: true, _sum: { amount: true },
  });
  const items = rows.map((r): IntegrityReport => {
    const signals = totals
      .filter((t) => t.room_id === r.room_id && t.user_id === r.user_id)
      .map((t) => ({ kind: t.kind as IntegrityKind, count: t._count, total: t._sum.amount ?? 0 }));
    const ratio = r.largest_paste !== null && r.solution_length ? Math.min(1, r.largest_paste / r.solution_length) : null;
    const start = r.started_at ?? r.created_at;
    return {
      duel_code: r.code, played_at: start.toISOString(), rated: r.rated,
      user: { id: r.user_id, username: r.username, won: r.winner_id === r.user_id },
      signals, largest_paste_ratio: ratio,
      attention: attentionScore(signals, ratio, (r.ended_at ?? new Date()).getTime() - start.getTime()),
    };
  });
  return { items, total: count!.n, page, limit };
}
