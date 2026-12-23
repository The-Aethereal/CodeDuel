import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Sandbox tests wait for containers; the limit protects the Docker daemon rather than our CPU.
    poolOptions: { forks: { maxForks: 3 } },
    projects: [
      { test: { name: 'unit', include: ['test/unit/**/*.test.ts'] } },
      {
        test: {
          name: 'sandbox',
          include: ['test/sandbox/**/*.test.ts'],
          testTimeout: 60_000,
          hookTimeout: 60_000,
          sequence: { concurrent: true },
          maxConcurrency: 4,
        },
      },
    ],
  },
});
