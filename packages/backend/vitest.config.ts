import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Integration forks each get their own database; keep in step with WORKERS in test/integration/targets.ts.
    minWorkers: 1,
    maxWorkers: 4,
    projects: [
      { test: { name: 'unit', include: ['test/unit/**/*.test.ts'], environment: 'node' } },
      {
        test: {
          name: 'integration',
          include: ['test/integration/**/*.test.ts'],
          environment: 'node',
          globalSetup: ['test/integration/globalSetup.ts'],
          setupFiles: ['test/integration/setup.ts'],
          testTimeout: 20_000,
          hookTimeout: 40_000,
          pool: 'forks',
        },
      },
    ],
  },
});
