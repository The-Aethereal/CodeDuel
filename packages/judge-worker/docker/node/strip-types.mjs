// Turns main.ts into main.js with Node's built-in TypeScript support.
import { readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';

const [input, output] = process.argv.slice(2);
const source = readFileSync(input, 'utf8');
try {
  let js;
  try {
    // Replaces types with spaces, so line and column numbers in stack traces stay right.
    js = stripTypeScriptTypes(source, { mode: 'strip' });
  } catch (err) {
    if (err.code !== 'ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX') throw err;
    // Enums, namespaces and parameter properties need real code generation.
    js = stripTypeScriptTypes(source, { mode: 'transform' });
  }
  writeFileSync(output, js);
} catch (err) {
  // For syntax errors the stack starts with the offending source line.
  console.error(String(err.stack ?? err).split('\n    at ')[0]);
  process.exit(1);
}
