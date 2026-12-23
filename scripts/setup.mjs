// First-run setup: creates .env from .env.example with freshly generated secrets.
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const at = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
if (existsSync(at('.env'))) {
  console.log('.env already exists, leaving it alone.');
} else {
  const secret = (n) => randomBytes(n).toString('base64url');
  const env = readFileSync(at('.env.example'), 'utf8')
    .replace(/^JWT_SECRET=$/m, `JWT_SECRET=${secret(48)}`)
    .replace(/^SEED_ADMIN_PASSWORD=$/m, `SEED_ADMIN_PASSWORD=${secret(12)}`)
    .replace(/^SEED_DEMO_PASSWORD=$/m, `SEED_DEMO_PASSWORD=${secret(12)}`);
  writeFileSync(at('.env'), env, { mode: 0o600 });
  console.log('Created .env. The seeded account passwords are in it.');
}
console.log('Next: npm run infra:up && npm run db:deploy && npm run db:seed && npm run judge:images && npm run dev');
