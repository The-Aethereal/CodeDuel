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

async function softReset(tx: Prisma.TransactionClient) {
  const users = await tx.user.findMany({
    where: { last_rated_at: { not: null } },
    select: { id: true, rating: true, rating_deviation: true, volatility: true },
  });
  for (const u of users) {
    const s = seasonSoftReset({ rating: u.rating, rd: u.rating_deviation, vol: u.volatility });
    await tx.user.update({ where: { id: u.id }, data: { rating: s.rating, rating_deviation: s.rd } });
  }
}
