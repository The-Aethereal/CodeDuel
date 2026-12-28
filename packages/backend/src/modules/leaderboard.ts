import { prisma, Prisma, type Season as SeasonRow } from '@codeduel/database';
import { ensureSeason } from '@codeduel/server-kit';
import { decayRd, leaderboardQuery, PROVISIONAL_RD, VOL_DEFAULT, type Leaderboard, type LeaderboardEntry, type Season } from '@codeduel/shared';
import type { Ctx } from '../context';
import type { Api } from '../http/endpoint';
import { notFound } from '../http/errors';

const toSeason = (s: SeasonRow): Season => ({
  number: s.number, name: s.name, starts_at: s.starts_at.toISOString(), ends_at: s.ends_at.toISOString(), is_active: s.is_active,
});

interface Row {
  user_id: string; rank: number; username: string; rating: number; rating_deviation: number; last_rated_at: Date | null;
  wins: number; losses: number; draws: number;
}
const toEntry = (r: Row): LeaderboardEntry => {
  const { rd } = decayRd({ rating: r.rating, rd: r.rating_deviation, vol: VOL_DEFAULT }, r.last_rated_at);
  return {
    rank: r.rank, username: r.username, rating: Math.round(r.rating), rd: Math.round(rd),
    wins: r.wins, losses: r.losses, draws: r.draws, provisional: rd > PROVISIONAL_RD,
  };
};

/** Players ranked by rating. Only rated games create standings or set `last_rated_at`, so both sources exclude casual players. */
const seasonRanking = (seasonId: string) => Prisma.sql`
  SELECT s.user_id, u.username, s.rating, u.rating_deviation, u.last_rated_at, s.wins, s.losses, s.draws,
    (row_number() OVER (ORDER BY s.rating DESC, s.user_id))::int AS rank
  FROM season_standings s JOIN "User" u ON u.id = s.user_id WHERE s.season_id = ${seasonId}::uuid AND NOT u.is_banned`;
const allTimeRanking = Prisma.sql`
  SELECT u.id AS user_id, u.username, u.rating, u.rating_deviation, u.last_rated_at,
    COALESCE(m.wins, 0) AS wins, COALESCE(m.losses, 0) AS losses, COALESCE(m.draws, 0) AS draws,
    (row_number() OVER (ORDER BY u.rating DESC, u.id))::int AS rank
  FROM "User" u LEFT JOIN (
    SELECT user_id, count(*) FILTER (WHERE result = 'win')::int AS wins, count(*) FILTER (WHERE result = 'loss')::int AS losses,
      count(*) FILTER (WHERE result = 'tie')::int AS draws
    FROM match_histories WHERE rated GROUP BY user_id) m ON m.user_id = u.id
  WHERE u.last_rated_at IS NOT NULL AND NOT u.is_banned`;

/** All-time rank of one player, or null while unranked. */
export async function rankOf(userId: string): Promise<number | null> {
  const [row] = await prisma.$queryRaw<{ rank: number }[]>`
    SELECT 1 + (SELECT count(*)::int FROM "User" o WHERE o.last_rated_at IS NOT NULL AND NOT o.is_banned
      AND (o.rating > u.rating OR (o.rating = u.rating AND o.id < u.id))) AS rank
    FROM "User" u WHERE u.id = ${userId}::uuid AND u.last_rated_at IS NOT NULL AND NOT u.is_banned`;
  return row?.rank ?? null;
}

/** One player's own line. Counting who is ahead reads an index, ranking everybody would not. */
async function ownEntry(userId: string, seasonId: string | null): Promise<LeaderboardEntry | null> {
  const [row] = seasonId
    ? await prisma.$queryRaw<Row[]>`
      SELECT s.user_id, u.username, s.rating, u.rating_deviation, u.last_rated_at, s.wins, s.losses, s.draws,
        1 + (SELECT count(*)::int FROM season_standings o JOIN "User" v ON v.id = o.user_id
          WHERE o.season_id = s.season_id AND NOT v.is_banned AND (o.rating > s.rating OR (o.rating = s.rating AND o.user_id < s.user_id))) AS rank
      FROM season_standings s JOIN "User" u ON u.id = s.user_id WHERE s.season_id = ${seasonId}::uuid AND s.user_id = ${userId}::uuid AND NOT u.is_banned`
    : await prisma.$queryRaw<Row[]>`
      SELECT u.id AS user_id, u.username, u.rating, u.rating_deviation, u.last_rated_at, m.wins, m.losses, m.draws,
        1 + (SELECT count(*)::int FROM "User" o WHERE o.last_rated_at IS NOT NULL AND NOT o.is_banned
          AND (o.rating > u.rating OR (o.rating = u.rating AND o.id < u.id))) AS rank
      FROM "User" u CROSS JOIN LATERAL (
        SELECT count(*) FILTER (WHERE result = 'win')::int AS wins, count(*) FILTER (WHERE result = 'loss')::int AS losses, count(*) FILTER (WHERE result = 'tie')::int AS draws
        FROM match_histories WHERE rated AND user_id = u.id) m
      WHERE u.id = ${userId}::uuid AND u.last_rated_at IS NOT NULL AND NOT u.is_banned`;
  return row ? toEntry(row) : null;
}

export function leaderboardRoutes(api: Api, ctx: Ctx): void {
  api.add({
    method: 'get', path: '/api/leaderboard', auth: 'optional', summary: 'Season standings or the all-time ladder', returns: 'Leaderboard', query: leaderboardQuery,
    async handler({ query, user }): Promise<Leaderboard> {
      const { page, limit } = query;
      let season: SeasonRow | null = null;
      if (query.season === 'current') season = await ensureSeason();
      else if (query.season !== 'all') {
        season = await prisma.season.findUnique({ where: { number: query.season } });
        if (!season) throw notFound('Season');
      }
      const from = (page - 1) * limit;
      // The page is the same for everyone and comes from memory. `me` depends on who asks and never does.
      const [shared, me] = await Promise.all([
        ctx.cache.get(`board:${season?.id ?? 'all'}:${page}:${limit}`, 5_000, async () => {
          const [rows, total] = await Promise.all([
            prisma.$queryRaw<Row[]>`WITH ranked AS (${season ? seasonRanking(season.id) : allTimeRanking}) SELECT * FROM ranked
              WHERE rank > ${from} AND rank <= ${from + limit} ORDER BY rank`,
            season
              ? prisma.seasonStanding.count({ where: { season_id: season.id, user: { is_banned: false } } })
              : prisma.user.count({ where: { last_rated_at: { not: null }, is_banned: false } }),
          ]);
          return { items: rows.map(toEntry), total };
        }),
        user ? ownEntry(user.id, season?.id ?? null) : null,
      ]);
      return { season: season && toSeason(season), me, ...shared, page, limit };
    },
  });
  api.add({
    method: 'get', path: '/api/seasons', auth: 'public', summary: 'All seasons, newest first', returns: 'Season[]',
    handler: async () => (await prisma.season.findMany({ orderBy: { number: 'desc' } })).map(toSeason),
  });
}
