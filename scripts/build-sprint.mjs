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
const publicFile = (path) => readFileSync(new URL('packages/frontend/public/' + path, root));

// The page carries the site's own stylesheets for one dark and one light theme, in the order the site
// loads them, and the typefaces those two use. Tailwind is not involved: these files are plain CSS.
const THEMES = { dark: 'apparatus', light: 'enamel' };
const sheets = ['tokens', 'shared', 'screens/home', 'screens/arena', 'screens/duel', 'screens/ide', 'screens/sprint', ...Object.values(THEMES).map((t) => 'themes/' + t)];
const styles = sheets.map((name) => read(`styles/${name}.css`)).join('\n');
const used = new Set([...styles.matchAll(/--font-[a-z]+:\s*'([^']+)'/g)].map((m) => m[1]));
const faces = read('styles/fonts.css').split('\n').filter((line) => used.has(line.match(/font-family: '([^']+)'/)?.[1]))
  .map((line) => line.replace(/url\('\/(fonts\/[^']+)'\)/, (_, file) => `url('data:font/woff2;base64,${publicFile(file).toString('base64')}')`)).join('\n');
assert(faces.includes('Archivo') && faces.includes('Instrument Sans'), 'Could not embed the typefaces');
const css = faces + '\n' + styles;
assert(!/url\(['"]?(?!data:|['"])/.test(css) && !/url\(['"](?!data:)/.test(css) && !/@(apply|import|theme)\b/.test(css), 'Expected plain CSS with nothing left to load');
const logo = read('components/logo.tsx').match(/<svg viewBox[\s\S]*?<\/svg>/)?.[0]?.replace(' aria-hidden ', ' aria-hidden="true" ').replaceAll('className=', 'class=');
assert(logo && !logo.includes('{'), 'Could not inline the logo');

// These five modules use named imports only. Keep the import list explicit.
// New external dependencies, unsupported syntax or duplicate names must fail the build.
const modules = ['components/epee-art', 'lib/storage', folder + 'puzzles', folder + 'engine', folder + 'view'];
const game = modules.map((path) => stripTypeScriptTypes(read(path + '.ts'))
  .replace(/^import\s*\{[^}]*\}\s*from\s*['"](?:\.\/puzzles|\.\/engine|\.\.\/\.\.\/lib\/storage|\.\.\/\.\.\/components\/epee-art)['"];?/gm, '')
  .replace(/^export (?=const |function )/gm, '')
  .trim()).join('\n\n');

const script = `
'use strict';
document.getElementById('theme').onclick = function () {
  const light = document.documentElement.dataset.theme === '${THEMES.dark}';
  document.documentElement.dataset.theme = light ? '${THEMES.light}' : '${THEMES.dark}';
  this.querySelector('.btn-label').textContent = light ? 'Dark mode' : 'Light mode';
};
${game}
mountSprint(document.querySelector('.sprint'));`;
assert(!/<\/script/i.test(script));
new Script(script, { filename: 'sprint.js' });

const page = `<!doctype html>
<!--
${license}-->
<html lang="en" data-theme="${THEMES.dark}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Bug Sprint · CodeDuel</title>
<style>
/* What the site gets from its reset. */
*, ::before, ::after { box-sizing: border-box; margin: 0; padding: 0; border: 0 solid var(--line); }
html { background: var(--bg); color-scheme: var(--scheme); -webkit-text-size-adjust: 100%; }
body { background: var(--bg); color: var(--fg); font: 400 var(--text) / 1.5 var(--font-ui); -webkit-font-smoothing: antialiased; }
h1, h2, h3 { font-size: inherit; font-weight: inherit; text-wrap: balance; }
button, input { font: inherit; color: inherit; background: none; }
button { cursor: pointer; }
a { color: inherit; }
svg { display: block; }
ol, ul { list-style: none; }
code, pre, kbd { font-family: var(--font-code); font-variant-ligatures: none; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
${css}
.offline-bar { justify-content: space-between; }
@media (prefers-reduced-motion: reduce) { *, ::before, ::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; transition-duration: .01ms !important; } }
</style>
</head>
<body>
<div class="app">
<header class="topbar offline-bar"><span class="logo">${logo}<span>CodeDuel</span></span><button id="theme" type="button" class="btn" data-variant="secondary" data-size="sm"><span class="btn-face"><span class="btn-label">Light mode</span></span></button></header>
<main class="sprint"><noscript>Turn on JavaScript to play Bug Sprint.</noscript></main>
</div>
<script>${script}
</script>
</body>
</html>
`;

mkdirSync(new URL('dist/', root), { recursive: true });
writeFileSync(new URL('dist/CodeDuel-Bug-Sprint.html', root), page);
console.log('Wrote dist/CodeDuel-Bug-Sprint.html');
