import { config } from 'dotenv';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { z } from 'zod';

/** Loads the nearest .env files walking up from the working directory; closer files win. */
export function loadEnvFiles(from = process.cwd()): void {
  for (let dir = from; ; dir = dirname(dir)) {
    const file = join(dir, '.env');
    if (existsSync(file)) config({ path: file, quiet: true });
    if (dirname(dir) === dir) return;
  }
}

/** Parses the environment once at boot and fails with a readable list instead of a crash later on. */
export function parseEnv<T extends z.ZodType>(schema: T): z.output<T> {
  loadEnvFiles();
  // Compose passes unset variables as empty strings; treat those as absent.
  const raw = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== ''));
  const parsed = schema.safeParse(raw);
  if (parsed.success) return parsed.data;
  const lines = parsed.error.issues.map((i) => `  ${i.path.join('.') || '(env)'}: ${i.message}`);
  throw new Error(`Invalid environment:\n${lines.join('\n')}`);
}
