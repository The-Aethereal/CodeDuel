import { defineConfig } from 'vite';

// Resolves React, Vite and the shared package from the repository's own node_modules: nothing to install.
export default defineConfig({
  root: import.meta.dirname,
  esbuild: { jsx: 'automatic' },
  server: { port: 5180, strictPort: true, fs: { allow: ['../..'] } },
  build: { rollupOptions: { input: { index: 'index.html', preview: 'preview.html' } } },
});
