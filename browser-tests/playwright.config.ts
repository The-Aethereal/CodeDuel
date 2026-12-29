import { defineConfig, devices } from '@playwright/test';

/** A zone in which it is about noon now, so that no test meets a midnight it did not ask for. */
const ahead = 12 - new Date().getUTCHours();
const NOON = ahead === 0 ? 'Etc/GMT' : `Etc/GMT${ahead > 0 ? '-' : '+'}${Math.abs(ahead)}`; // the signs in these names are reversed

/**
 * Against a stack that is already running and seeded, `npm run dev` unless told otherwise:
 *
 *   E2E_WEB      its address
 *   E2E_API      the address of the API
 *   E2E_SQL      a command that takes SQL on standard input
 *   E2E_CHANNEL  msedge or chrome, to use an installed browser instead of `npx playwright install chromium`
 */
export default defineConfig({
  testDir: '.',
  outputDir: 'results',
  // A slow judge on a small runner. Nothing here waits for a time, only for something to appear.
  timeout: 120_000,
  expect: { timeout: 20_000 },
  fullyParallel: true,
  workers: 3,
  forbidOnly: !!process.env.CI,
  // No second chance: a test that fails now and then has found something.
  retries: 0,
  reporter: process.env.CI ? [['github'], ['list'], ['html', { open: 'never', outputFolder: 'report' }]] : 'list',
  use: {
    ...devices['Desktop Chrome'],
    viewport: { width: 1440, height: 900 },
    baseURL: process.env.E2E_WEB ?? 'http://localhost:3000',
    channel: process.env.E2E_CHANNEL,
    timezoneId: NOON,
    actionTimeout: 20_000,
    navigationTimeout: 45_000,
    trace: 'retain-on-failure',
  },
});
