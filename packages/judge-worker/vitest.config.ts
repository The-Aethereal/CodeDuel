import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Two sandboxed tests at a time in total: enough to stay near a minute, and gentle on the machine.
    poolOptions: { forks: { maxForks: 1 } },
    projects: [
      { test: { name: 'unit', include: ['test/unit/**/*.test.ts'] } },
      {
        test: {
          name: 'sandbox',
          include: ['test/sandbox/**/*.test.ts'],
          testTimeout: 60_000,
          hookTimeout: 60_000,
          sequence: { concurrent: true },
          maxConcurrency: 2,
        },
      },
    ],
  },
});
