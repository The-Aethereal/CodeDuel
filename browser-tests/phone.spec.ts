import { expect, PHONE, sideways, test } from './support';

const PUBLIC = ['/', '/login', '/signup', '/problems', '/problems/touch-count', '/duels', '/duels/ZZZZZZ', '/leaderboard', '/sprint', '/privacy', '/fair-play', '/nobody-lives-here'];

test.describe('at 390 pixels nothing sticks out', () => {
  test.use(PHONE);
  test('for a visitor', async ({ page }) => {
    for (const path of PUBLIC) {
      await page.goto(path);
      await expect(page.getByRole('main')).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('[role=status][aria-label^=Loading]')).toHaveCount(0);
      expect(await sideways(page), path).toEqual([]);
    }
  });
});
test('nor for a player with the widest name there is', async ({ player }) => {
  const { page, name } = await player('WWWWWWWWWWW', PHONE);
  for (const path of ['/', '/problems', '/problems/touch-count', '/duels', '/leaderboard', `/u/${name}`, '/settings']) {
    await page.goto(path);
    await expect(page.getByRole('banner')).toContainText('WWW');
    await expect(page.locator('[role=status][aria-label^=Loading]')).toHaveCount(0);
    expect(await sideways(page), path).toEqual([]);
  }
});
