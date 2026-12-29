import { api, codeOf, expect, finishRun, newName, signUpByApi, slowDown, solutionOf, test } from './support';

test('races a recording that never passes for a live opponent', async ({ player }) => {
  // Somebody solved a problem against the clock. That is the recording, unless an earlier one is closer.
  const star = await signUpByApi(newName('star'));
  const { code } = await api<{ code: string }>('/ghosts', star, { recording: false });
  const live = () => api<{ phase: string; problem: { id: string; slug: string } }>(`/duels/${code}`, star);
  await expect.poll(async () => (await live()).phase, { timeout: 30_000 }).toBe('live');
  const { problem } = await live();
  await api('/submissions', star, { problem_id: problem.id, language: 'cpp', source_code: await solutionOf(problem.slug), duel_code: code });
  await expect.poll(async () => (await live()).phase, { timeout: 60_000 }).toBe('finished');
  slowDown(`code = '${code}'`);

  const { page } = await player('gil');
  await page.goto('/duels');
  await page.getByRole('button', { name: 'Race a recording' }).click();
  await page.waitForURL(/\/duels\/[A-Z0-9]{6}$/);
  await expect(page.locator('.bout .ghost-tag')).toContainText('recorded', { timeout: 30_000 });

  const mine = codeOf(page);
  await finishRun(page, `duel:${mine}`);
  await page.goto(`/duels/${mine}/recap`);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('recording');
  await page.goto('/duels');
  await expect(page.getByText(/You are Foil, 1200/)).toBeVisible(); // nothing at stake
});
