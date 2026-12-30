import { codeOf, editor, expect, haveWritten, ready, slugOnScreen, solutionOf, SUBMIT, test, write, type Player } from './support';

async function ratedDuel(host: Player, guest: Player): Promise<string> {
  await host.page.goto('/duels');
  await host.page.getByText('Easy', { exact: true }).click();
  await host.page.getByRole('switch', { name: 'Rated' }).click();
  await host.page.getByRole('button', { name: 'Open a lobby' }).click();
  await host.page.waitForURL(/\/duels\/[A-Z0-9]{6}$/);
  const code = codeOf(host.page);
  await guest.page.goto(`/duels/${code}`);
  await guest.page.getByRole('button', { name: 'Take the seat' }).click();
  await host.page.getByRole('button', { name: /^Start/ }).click();
  await Promise.all([host, guest].map((p) => ready(p.page)));
  return code;
}

test('runs from the lobby to the recap in two browsers, over a reload in the middle', async ({ player }) => {
  const [ann, ben] = [await player('ann'), await player('ben')];
  const code = await ratedDuel(ann, ben);
  const slug = await slugOnScreen(ann.page);

  // Ben is wrong first. Ann sees how far he got, and nothing of how.
  await haveWritten(ben.page, `duel:${code}`, 'int main() { return 0; } // the secret of ben');
  await ben.page.getByRole('button', { name: SUBMIT }).click();
  await expect(ben.page.getByText('Wrong answer').first()).toBeVisible({ timeout: 60_000 });
  await expect(ann.page.locator('.bout')).toContainText('1 attempt');
  await expect(ann.page.locator('body')).not.toContainText('the secret of ben');

  // Ann reloads: same duel, same problem, her code still there, and the clock has not started again.
  const clock = async () => { const [m, s] = (await ann.page.locator('.bout').innerText()).match(/(\d+)\s*:\s*(\d\d)/)!.slice(1).map(Number); return m! * 60 + s!; };
  const before = await clock();
  await write(ann.page);
  await ann.page.keyboard.press('ControlOrMeta+End');
  await ann.page.keyboard.insertText('// half an idea');
  await expect.poll(() => ann.page.evaluate((c) => Object.keys(localStorage).filter((k) => k.startsWith(`cd-draft:duel:${c}`)).map((k) => localStorage.getItem(k)).join(''), code)).toContain('half an idea');
  await ann.page.reload();
  await ready(ann.page);
  await expect(editor(ann.page)).toContainText('half an idea');
  expect(await clock()).toBeLessThanOrEqual(before);

  await haveWritten(ann.page, `duel:${code}`, await solutionOf(slug));
  await ann.page.getByRole('button', { name: SUBMIT }).click();
  await expect(ann.page.getByRole('dialog').getByText(/^You won/)).toBeVisible({ timeout: 60_000 });
  await expect(ben.page.getByRole('dialog').getByText(`${ann.name} won`)).toBeVisible();

  // The old rating, the new one and the change stand on one line, at the same height for both players.
  for (const { page } of [ann, ben]) {
    const numbers = page.locator('.result-ratings .num');
    await expect(numbers).toHaveCount(6);
    const middles = await numbers.evaluateAll((all) => all.map((e) => e.getBoundingClientRect()).map((r) => r.top + r.height / 2));
    expect(Math.max(...middles) - Math.min(...middles)).toBeLessThan(8);
  }

  await ben.page.getByRole('dialog').getByRole('link', { name: 'Recap and replay' }).click();
  await expect(ben.page.getByRole('heading', { level: 1 })).toContainText(ann.name);
  await expect(ben.page.locator('body')).toContainText('#include'); // now both may read both
  await expect(ben.page.locator('body')).toContainText('the secret of ben');
});

test('opens one lobby on a double click', async ({ player }) => {
  const { page } = await player('dbl');
  await page.goto('/duels');
  const sent: string[] = [];
  page.on('request', (r) => r.method() === 'POST' && /\/api\/duels$/.test(r.url()) && sent.push(r.url()));
  await page.getByRole('button', { name: 'Open a lobby' }).dblclick();
  await page.waitForURL(/\/duels\/[A-Z0-9]{6}$/);
  await expect(page.getByText('Waiting for an opponent').first()).toBeVisible();
  expect(sent).toHaveLength(1);
});
