import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@codeduel/database';
import { databaseUrl, WORKERS } from './targets';

/** Migrates the test database once and clones it for the other workers, which is much faster than migrating each. */
export default async function setup(): Promise<void> {
  const url = new URL(databaseUrl(1));
  const name = url.pathname.slice(1);
  if (!/test/.test(name)) throw new Error(`Refusing to run destructive tests against database "${name}"`);
  const admin = new URL(url);
  admin.pathname = '/postgres';
  const db = new PrismaClient({ datasourceUrl: admin.href });
  try {
    const exists = await db.$queryRaw<unknown[]>`SELECT 1 FROM pg_database WHERE datname = ${name}`;
    if (exists.length === 0) await db.$executeRawUnsafe(`CREATE DATABASE "${name}"`);
    const prismaCli = createRequire(import.meta.url).resolve('prisma/build/index.js');
    execFileSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
      cwd: fileURLToPath(new URL('../../../database', import.meta.url)),
      env: { ...process.env, DATABASE_URL: url.href },
      stdio: 'pipe',
    });
    for (let worker = 2; worker <= WORKERS; worker++) {
      await db.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${name}_${worker}" WITH (FORCE)`);
      await db.$executeRawUnsafe(`CREATE DATABASE "${name}_${worker}" TEMPLATE "${name}"`);
    }
  } finally {
    await db.$disconnect();
  }
}
