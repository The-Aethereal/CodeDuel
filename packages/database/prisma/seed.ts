/**
 * Seeds an administrator and the starter problem set. Safe to run repeatedly: existing accounts and
 * problems are left alone unless `--force` is given, which rewrites problem statements and tests.
 *
 * `--demo` (default outside production) also adds demo players with a history of finished duels, so
 * the ladder, recaps and replays have something to show.
 */
import bcrypt from 'bcryptjs';
import { rateDuel, newRating, type RatingState } from '../../shared/src/rating';
import { prisma, type Prisma } from '../src/index';
import { easy } from './problems/easy';
import { hard } from './problems/hard';
import { library } from './problems/library/index';
import { Rng, type SeedProblem } from './problems/kit';
import { medium } from './problems/medium';

const force = process.argv.includes('--force');
const production = process.env.NODE_ENV === 'production';
const demo = process.argv.includes('--demo') || (!production && !process.argv.includes('--no-demo'));
const STARTERS = [...easy, ...medium, ...hard];
const PROBLEMS = [...STARTERS, ...library];
const DEMO_PLAYERS = ['parry_queen', 'segfault_sam', 'nullbyte', 'riposte', 'lazy_prop', 'amortized', 'big_o_no', 'tle_again'];
/** Publication dates give "newest first" a meaningful order: starters one per day, then the library two hours apart. */
const EPOCH = Date.UTC(2026, 10, 1);
const publishedAt = (i: number) => new Date(EPOCH + Math.min(i, STARTERS.length) * 86_400_000 + Math.max(0, i - STARTERS.length) * 7_200_000);

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. Run \`npm run setup\` or export it.`);
  return value;
}

async function seedAccounts() {
  const email = (process.env.SEED_ADMIN_EMAIL || 'admin@codeduel.local').toLowerCase();
  const admin =
    (await prisma.user.findUnique({ where: { email } })) ??
    (await prisma.user.create({
      data: { email, username: 'admin', role: 'admin', password_hash: await bcrypt.hash(required('SEED_ADMIN_PASSWORD'), 11) },
    }));
  if (demo) {
    const password_hash = await bcrypt.hash(required('SEED_DEMO_PASSWORD'), 11);
    await prisma.user.createMany({
      data: DEMO_PLAYERS.map((username) => ({ username, email: `${username}@codeduel.local`, password_hash })),
      skipDuplicates: true,
    });
  }
  return admin;
}

async function seedProblem(p: SeedProblem, index: number, authorId: string): Promise<boolean> {
  const existing = await prisma.problem.findUnique({ where: { slug: p.slug }, select: { id: true } });
  if (existing && !force) return false;
  const tests = [
    ...p.samples.map((s) => ({ input: s.input, is_sample: true, explanation: s.explanation ?? null })),
    // Library tests must be the very ones verify.ts checked.
    ...p.tests(new Rng(index < STARTERS.length ? index + 1 : 1)).map((input) => ({ input, is_sample: false, explanation: null })),
  ];
  const checker = p.checker;
  const data = {
    slug: p.slug,
    title: p.title,
    description: p.description,
    input_format: p.input_format,
    output_format: p.output_format,
    constraints: p.constraints,
    editorial: p.editorial,
    difficulty: p.difficulty,
    time_limit_ms: p.time_limit_ms ?? 2000,
    memory_limit_mb: p.memory_limit_mb ?? 256,
    is_published: true,
    created_by: authorId,
    created_at: publishedAt(index),
    checker_type: checker?.type ?? 'lines',
    float_tolerance: checker?.type === 'float' ? checker.tolerance : 1e-6,
    checker_language: checker?.type === 'custom' ? 'python' : null,
    checker_source: checker?.type === 'custom' ? checker.python : null,
    reference_language: 'cpp',
    reference_source: p.reference,
    generator_language: p.generator ? 'python' : null,
    generator_source: p.generator ?? null,
  } as const;
  const tags = p.tags.map((name) => ({ where: { name }, create: { name } }));
  const { id } = existing
    ? await prisma.problem.update({ where: { id: existing.id }, data: { ...data, tags: { set: [], connectOrCreate: tags } } })
    : await prisma.problem.create({ data: { ...data, tags: { connectOrCreate: tags } } });
  await prisma.testCase.deleteMany({ where: { problem_id: id } });
  for (const [order_index, t] of tests.entries()) {
    // One at a time: a problem's tests together can exceed what a single statement should carry.
    await prisma.testCase.create({
      data: {
        problem_id: id, order_index, input_data: t.input, expected_output: `${p.solve(t.input)}\n`,
        is_sample: t.is_sample, explanation: t.explanation,
      },
    });
  }
  return true;
}

/** Plays out past duels with the real rating engine, so every number on the demo ladder is consistent. */
async function seedDemoDuels(now: Date) {
  const users = await prisma.user.findMany({ where: { username: { in: DEMO_PLAYERS } } });
  if (users.length < 2 || (await prisma.duelRoom.count({ where: { participants: { some: { user_id: users[0]!.id } } } }))) return 0;
  const problems = await prisma.problem.findMany({
    where: { slug: { in: PROBLEMS.map((p) => p.slug) } },
    include: { _count: { select: { test_cases: true } } },
  });
  const rng = new Rng(77);
  const q = Math.floor(now.getUTCMonth() / 3);
  const year = now.getUTCFullYear();
  const season =
    (await prisma.season.findFirst({ where: { is_active: true } })) ??
    (await prisma.season.create({
      data: {
        number: 1,
        name: `${['Winter', 'Spring', 'Summer', 'Autumn'][q]} ${year}`,
        starts_at: new Date(Date.UTC(year, q * 3, 1)),
        ends_at: new Date(Date.UTC(year, q * 3 + 3, 1)),
      },
    }));
  const strength = new Map(users.map((u) => [u.id, DEMO_PLAYERS.length - DEMO_PLAYERS.indexOf(u.username)]));
  const state = new Map<string, RatingState & { peak: number; w: number; l: number }>(
    users.map((u) => [u.id, { ...newRating(), peak: 1200, w: 0, l: 0 }]),
  );
  const ROUNDS = 60;
  const solved = new Map<string, { user_id: string; problem_id: string; solved_at: Date }>();
  for (let i = 0; i < ROUNDS; i++) {
    const a = rng.pick(users);
    const b = rng.pick(users.filter((u) => u.id !== a.id));
    const problem = rng.pick(problems);
    const pWin = 1 / (1 + Math.exp(-(strength.get(a.id)! - strength.get(b.id)!) * 0.45));
    const [winner, loser] = rng.next() < pWin ? [a, b] : [b, a];
    const started = new Date(now.getTime() - (ROUNDS - i) * 11 * 3_600_000 - rng.int(0, 3_600_000));
    const elapsed = rng.int(4 * 60_000, 19 * 60_000);
    const ended = new Date(started.getTime() + elapsed);
    const [sw, sl] = [state.get(winner.id)!, state.get(loser.id)!];
    const [nw, nl] = rateDuel(sw, sl, 1);
    const total = problem._count.test_cases;
    const at = (f: number) => new Date(started.getTime() + Math.floor(elapsed * f));
    const source = problem.reference_source!;
    const lines = source.split('\n');
    const sub = (user_id: string, when: Date, passed: number, ac: boolean): Prisma.SubmissionCreateManyRoomInput => ({
      user_id, problem_id: problem.id, language: 'cpp', source_code: ac ? source : lines.slice(0, -4).join('\n') + '\n}\n',
      status: ac ? 'accepted' : rng.pick(['wrong_answer', 'time_limit_exceeded', 'runtime_error'] as const),
      passed_tests: passed, total_tests: total, score: Math.floor((passed / total) * 100), exec_time_ms: rng.int(3, 180),
      memory_used_mb: rng.int(36, 180) / 10, submitted_at: when, judged_at: new Date(when.getTime() + 1400),
    });
    const frames = (user_id: string, share: number): Prisma.DuelSnapshotCreateManyRoomInput[] =>
      Array.from({ length: 24 }, (_, k) => ({
        user_id, at_ms: Math.floor((elapsed * (k + 1)) / 25), language: 'cpp' as const,
        source: lines.slice(0, Math.max(3, Math.ceil(lines.length * share * ((k + 1) / 24)))).join('\n'),
      }));
    const change = (n: RatingState, o: RatingState) => Math.round(n.rating) - Math.round(o.rating);
    const history = (user: string, other: string, result: string, n: RatingState, o: RatingState) => ({
      user_id: user, opponent_id: other, result, rated: true, season_id: season.id, elo_change: change(n, o),
      new_elo: Math.round(n.rating), created_at: ended,
    });
    await prisma.duelRoom.create({
      data: {
        code: `D${rng.string(5, '23456789ABCDEFGHJKMNPQRSTUVWXYZ')}`, difficulty: problem.difficulty, duration_mins: 30, status: 'FINISHED',
        source: 'MATCHMAKING', rated: true, problem_id: problem.id, creator_id: a.id, season_id: season.id, created_at: started,
        started_at: started, ends_at: new Date(started.getTime() + 1_800_000), ended_at: ended, winner_id: winner.id, end_reason: 'SOLVED',
        participants: { create: [a, b].map((u, seat) => ({ user_id: u.id, seat, joined_at: started })) },
        submissions: {
          createMany: {
            data: [
              sub(winner.id, at(0.55), rng.int(1, total - 1), false),
              sub(loser.id, at(0.7), rng.int(0, total - 1), false),
              ...(rng.next() < 0.5 ? [sub(loser.id, at(0.88), rng.int(1, total - 1), false)] : []),
              sub(winner.id, at(0.995), total, true),
            ],
          },
        },
        snapshots: { createMany: { data: [...frames(winner.id, 1), ...frames(loser.id, 0.7)] } },
        match_histories: { create: [history(winner.id, loser.id, 'win', nw, sw), history(loser.id, winner.id, 'loss', nl, sl)] },
      },
    });
    const key = `${winner.id}:${problem.id}`;
    if (!solved.has(key)) solved.set(key, { user_id: winner.id, problem_id: problem.id, solved_at: ended });
    state.set(winner.id, { ...nw, peak: Math.max(sw.peak, nw.rating), w: sw.w + 1, l: sw.l });
    state.set(loser.id, { ...nl, peak: Math.max(sl.peak, nl.rating), w: sl.w, l: sl.l + 1 });
  }
  await prisma.solvedProblem.createMany({ data: [...solved.values()], skipDuplicates: true });
  for (const [id, s] of state) {
    if (s.w + s.l === 0) continue;
    const solvedCount = await prisma.solvedProblem.count({ where: { user_id: id } });
    await prisma.user.update({
      where: { id },
      data: {
        rating: s.rating, rating_deviation: s.rd, volatility: s.vol, peak_rating: s.peak, last_rated_at: now, problems_solved_count: solvedCount,
      },
    });
    await prisma.seasonStanding.create({
      data: { season_id: season.id, user_id: id, rating: s.rating, peak_rating: s.peak, wins: s.w, losses: s.l },
    });
  }
  await prisma.$executeRaw`
    UPDATE "Problem" p SET submissions_count = s.n, accepted_count = s.ac
    FROM (SELECT problem_id, COUNT(*)::int n, COUNT(*) FILTER (WHERE status = 'accepted')::int ac FROM "Submission" GROUP BY 1) s
    WHERE s.problem_id = p.id`;
  return ROUNDS;
}

async function main() {
  const admin = await seedAccounts();
  let written = 0;
  for (const [i, p] of PROBLEMS.entries()) if (await seedProblem(p, i, admin.id)) written++;
  const duels = demo ? await seedDemoDuels(new Date()) : 0;
  console.log(`Seeded ${written} of ${PROBLEMS.length} problems, ${duels} demo duels. Administrator: ${admin.email}`);
}

main()
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
