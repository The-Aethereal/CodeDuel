import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts', 'src/tracing.ts'],
  format: 'esm',
  platform: 'node',
  target: 'node22',
  sourcemap: true,
  clean: true,
  // Workspace packages are TypeScript source and must be bundled. Everything from npm stays outside,
  // including what only those packages depend on, or tracing could not patch it.
  noExternal: [/^@codeduel\//],
  external: [/^(?!@codeduel\/)[a-z@]/],
});
