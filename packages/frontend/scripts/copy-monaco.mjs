// Serves Monaco from our own origin instead of a CDN, so the editor works offline and under a strict CSP.
import { cpSync, existsSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const pkg = dirname(require.resolve('monaco-editor/package.json'));
const target = fileURLToPath(new URL('../public/monaco/vs', import.meta.url));
if (existsSync(target)) rmSync(target, { recursive: true });
cpSync(join(pkg, 'min', 'vs'), target, { recursive: true });
