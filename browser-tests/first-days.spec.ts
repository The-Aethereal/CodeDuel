import { codeOf, expect, finishRun, haveWritten, PHONE, ready, slowDown, solutionOf, sql, SUBMIT, test } from './support';

test('leads a new player on a phone through the first steps, and on the next day too', async ({ player }) => {
  const { page, name } = await player('new', PHONE);
  const list = page.getByRole('region', { name: 'Getting started' });
  await expect(list.getByRole('img', { name: 'Done' })).toHaveCount(1);

  await list.getByRole('link', { name: /^Open / }).click();
  await page.waitForURL(/\/problems\/./);
  const slug = page.url().split('/').pop()!;
  await haveWritten(page, slug, await solutionOf(slug));
  await page.getByRole('button', { name: SUBMIT }).click();
  await page.getByRole('link', { name: 'Finish your first duel' }).click({ timeout: 60_000 });

  await page.getByRole('button', { name: /Race a recording|Run against the clock/ }).click();
  await page.waitForURL(/\/duels\/[A-Z0-9]{6}$/);
  await ready(page);
  const first = codeOf(page);
  await finishRun(page, `duel:${first}`);

  await page.goto('/problems');
  await expect(list.getByRole('img', { name: 'Done' })).toHaveCount(3);
  await expect(list).toContainText(/Opens \w+day at 00:00 your time/);

  // A day goes by, and with it everything they did.
  const id = sql(`SELECT id FROM "User" WHERE username = '${name}'`);
  const rooms = `id IN (SELECT room_id FROM duel_participants WHERE user_id = '${id}')`;
  sql(`UPDATE "User" SET created_at = created_at - interval '1 day' WHERE id = '${id}';
       UPDATE "Submission" SET submitted_at = submitted_at - interval '1 day', judged_at = judged_at - interval '1 day' WHERE user_id = '${id}';
       UPDATE solved_problems SET solved_at = solved_at - interval '1 day' WHERE user_id = '${id}';
       UPDATE duel_rooms SET started_at = started_at - interval '1 day', ends_at = ends_at - interval '1 day', ended_at = ended_at - interval '1 day' WHERE ${rooms}`);
  slowDown(rooms);
  await page.goto('/');
  await list.getByRole('button', { name: 'Race my recording' }).or(list.getByRole('link', { name: 'Open it' })).click();
  await page.waitForURL(/\/duels\/[A-Z0-9]{6}$|\/problems\/./);
  await ready(page);
  if (page.url().includes('/duels/')) {
    await finishRun(page, `duel:${codeOf(page)}`);
    await expect(page.getByText('You beat the recording').first()).toBeVisible(); // their own of yesterday
  } else {
    // The recording was faster, so there is none of their own yet. Then it is the daily problem.
    const daily = page.url().split('/').pop()!;
    await haveWritten(page, daily, await solutionOf(daily));
    await page.getByRole('button', { name: SUBMIT }).click();
    await expect(page.getByText('Every test passed.')).toBeVisible({ timeout: 60_000 });
  }

  await page.goto('/problems');
  const done = page.getByRole('region', { name: 'All four done' });
  await expect(done.getByRole('img', { name: 'Done' })).toHaveCount(4);
  await done.getByRole('button', { name: 'Close' }).click();
  await expect(done).toBeHidden();
  await page.goto(`/u/${name}`);
  await expect(page.locator('main')).toContainText(/Streak\s*2/);
});
