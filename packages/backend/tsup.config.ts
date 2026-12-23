import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts', 'src/tracing.ts'],
  format: 'esm',
  target: 'node22',
  sourcemap: true,
  clean: true,
  // The workspace packages ship TypeScript source, so they are compiled in; everything else stays in node_modules.
  skipNodeModulesBundle: true,
  noExternal: [/^@codeduel\//],
});
