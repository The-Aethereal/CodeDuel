import { prisma, type Prisma, type Season } from '@codeduel/database';
import { seasonSoftReset } from '@codeduel/shared';

const LOCK = 7_402_001; // advisory lock id for season rollover

function quarter(now: Date) {
  const q = Math.floor(now.getUTCMonth() / 3);
  const y = now.getUTCFullYear();
  return {
    name: `${['Winter', 'Spring', 'Summer', 'Autumn'][q]} ${y}`,
    starts: new Date(Date.UTC(y, q * 3, 1)),
    ends: new Date(Date.UTC(y, q * 3 + 3, 1)),
  };
}

/**
 * The open season, kept open until the caller's transaction ends. Closing it needs the exclusive lock on
 * its row, so the soft reset sees every result written under this one, and a result that arrives during
 * the change waits and lands in the new season.
 */
export async function holdSeason(tx: Prisma.TransactionClient): Promise<string | null> {
  // Twice: after waiting for a change of season the first query finds its row closed, and only a new
  // statement can see the season that replaced it.
  for (let attempt = 0; attempt < 2; attempt++) {
    const [open] = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM seasons WHERE is_active ORDER BY number DESC LIMIT 1 FOR SHARE`;
    if (open) return open.id;
  }
  return null;
}

/** Returns the running season, closing an expired one and opening the next exactly once across replicas. */
export async function ensureSeason(now = new Date()): Promise<Season> {
  const running = await prisma.season.findFirst({
    where: { is_active: true, ends_at: { gt: now } },
    orderBy: { number: 'desc' },
  });
  if (running) return running;
  return prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${LOCK})`;
      const again = await tx.season.findFirst({ where: { is_active: true, ends_at: { gt: now } } });
      if (again) return again;
      const last = await tx.season.findFirst({ orderBy: { number: 'desc' } });
      if (last) {
        await tx.season.updateMany({ where: { is_active: true }, data: { is_active: false } });
        await softReset(tx);
      }
      const q = quarter(now);
      return tx.season.create({
        data: { number: (last?.number ?? 0) + 1, name: q.name, starts_at: q.starts, ends_at: q.ends },
      });
    },
    { timeout: 60_000 },
  );
}

/** Locks the players before reading them, in id order like everyone else: no lost update, no deadlock. */
async function softReset(tx: Prisma.TransactionClient) {
  const users = await tx.$queryRaw<{ id: string; rating: number; rd: number; vol: number }[]>`
    SELECT id, rating, rating_deviation AS rd, volatility AS vol FROM "User" WHERE last_rated_at IS NOT NULL ORDER BY id FOR UPDATE`;
  const after = users.map(seasonSoftReset);
  await tx.$executeRaw`
    UPDATE "User" u SET rating = n.rating, rating_deviation = n.rd
    FROM unnest(${users.map((u) => u.id)}::uuid[], ${after.map((s) => s.rating)}::float8[], ${after.map((s) => s.rd)}::float8[]) AS n(id, rating, rd)
    WHERE u.id = n.id`;
}
