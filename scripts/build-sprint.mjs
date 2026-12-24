// Node 24. This export also works in a fresh checkout before npm install.
// The app and offline page use the same DOM controller, puzzles and score rules.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { Script } from 'node:vm';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL('packages/frontend/src/' + path, root), 'utf8');
const folder = 'features/sprint/';
const license = readFileSync(new URL('LICENSE', root), 'utf8');
const colors = read('app/globals.css').match(/:root \{[\s\S]*?(?=@theme inline)/)?.[0];
assert(colors?.includes('[data-theme=') && colors.includes('--you-mark'), 'Could not locate both themes');
const logo = read('components/logo.tsx').match(/<svg viewBox[\s\S]*?<\/svg>/)?.[0]
  ?.replace(/ aria-hidden className=\{.*?\} /, ' aria-hidden="true" width="23" height="23" ')
  .replaceAll('strokeWidth', 'stroke-width').replaceAll('strokeLinecap', 'stroke-linecap');
assert(logo && !logo.includes('{'), 'Could not inline the logo');
const icon = Buffer.from(read(folder + 'bug.svg')).toString('base64');
const css = read(folder + 'sprint.css').replace('./bug.svg', 'data:image/svg+xml;base64,' + icon);
assert(css.includes(icon) && !/url\(['"]?(?!data:|['"])/.test(css), 'Expected only embedded images');

// These four modules use named imports only. Keep the import list explicit.
// New external dependencies, unsupported syntax or duplicate names must fail the build.
const modules = ['lib/storage', folder + 'puzzles', folder + 'engine', folder + 'view'];
const game = modules.map((path) => stripTypeScriptTypes(read(path + '.ts'))
  .replace(/^import\s*\{[^}]*\}\s*from\s*['"](?:\.\/puzzles|\.\/engine|\.\.\/\.\.\/lib\/storage)['"];?/gm, '')
  .replace(/^export (?=const |function )/gm, '')
  .trim()).join('\n\n');

const script = `
'use strict';
document.getElementById('theme').onclick = function () {
  const light = document.documentElement.dataset.theme === 'dark';
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
  this.textContent = light ? 'Dark mode' : 'Light mode';
};
${game}
mountSprint(document.querySelector('.sprint'));`;
assert(!/<\/script/i.test(script));
new Script(script, { filename: 'sprint.js' });

const page = `<!doctype html>
<!--
${license}-->
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Bug Sprint · CodeDuel</title>
<style>
${colors}
:root { --font-geist-mono: ui-monospace, Consolas, "Liberation Mono"; font-family: system-ui,sans-serif; background: var(--bg); color: var(--fg); }
* { box-sizing: border-box; }
body { margin: 0 0 40px; }
header { display: flex; align-items: center; padding: 14px clamp(16px,4vw,52px); border-bottom: 1px solid var(--line); gap: 9px; font: 600 16px var(--font-geist-mono),monospace; }
header button { margin-left: auto; background: none; color: var(--muted); border: 1px solid var(--line-strong); cursor: pointer; border-radius: 6px; font: 500 13px system-ui; padding: 6px 12px; }
header button:hover { color: var(--fg); }
${css}
</style>
</head>
<body>
<header>${logo}CodeDuel<button id="theme" type="button">Light mode</button></header>
<main class="sprint"><noscript>Turn on JavaScript to play Bug Sprint.</noscript></main>
<script>${script}
</script>
</body>
</html>
`;

mkdirSync(new URL('dist/', root), { recursive: true });
writeFileSync(new URL('dist/CodeDuel-Bug-Sprint.html', root), page);
console.log('Wrote dist/CodeDuel-Bug-Sprint.html');
