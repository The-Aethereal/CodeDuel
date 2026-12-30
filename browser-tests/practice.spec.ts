import type { Page } from '@playwright/test';
import { editor, expect, haveWritten, ready, SUBMIT, test, write } from './support';

const SUM = 'n = int(input())\nprint(sum(map(int, input().split())))\n';
const draftOf = (page: Page, language: string) => page.evaluate((key) => localStorage.getItem(key), `cd-draft:touch-count:${language}`);

test('solves a problem that was typed into the editor', async ({ player }) => {
  const { page } = await player('pia');
  await page.goto('/problems/touch-count');
  await ready(page);
  await page.getByRole('combobox', { name: 'Language' }).selectOption('python');
  await write(page);
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.insertText(SUM);
  await page.getByRole('button', { name: /^Run/ }).first().click();
  await expect(page.getByRole('region', { name: 'Results' })).toContainText('All 2 samples passed', { timeout: 60_000 });
  await page.getByRole('button', { name: SUBMIT }).click();
  await expect(page.getByText('Every test passed.')).toBeVisible({ timeout: 60_000 });
  await page.goto('/problems?q=Touch+count');
  await expect(page.getByRole('row', { name: /Touch count/ }).getByRole('img', { name: 'Solved' })).toBeVisible();
});

test('leads from a wrong answer on a hidden test to an input that shows it', async ({ player }) => {
  const { page } = await player('wim');
  await page.goto('/problems/touch-count');
  // Right for up to four numbers, as in the samples.
  await haveWritten(page, 'touch-count', '#include <iostream>\nint main() { int n; std::cin >> n; long long s = 0, x; for (int i = 0; i < n && i < 4; i++) { std::cin >> x; s += x; } std::cout << s << "\\n"; }\n');
  await page.getByRole('button', { name: SUBMIT }).click();
  await page.getByRole('button', { name: 'Open the stress test' }).click({ timeout: 60_000 });
  await page.evaluate((brute) => localStorage.setItem('cd-stress:touch-count', JSON.stringify({ brute: { language: 'python', source: brute } })), SUM);
  await page.reload();
  await ready(page);
  await page.getByRole('tab', { name: 'Stress' }).click();
  await page.getByRole('button', { name: 'Find a counterexample' }).click();
  await expect(page.getByText(/the programs disagree/).first()).toBeVisible({ timeout: 60_000 });
});

test('keeps what is typed without a pause, even when the browser dies', async ({ player }) => {
  const { page, context } = await player('cas');
  await page.goto('/problems/touch-count');
  await ready(page);
  await write(page);
  await page.keyboard.press('ControlOrMeta+End');
  // Never a pause long enough for a save that waits for one.
  let stillTyping = true;
  const typing = page.keyboard.type(`// ${'steady '.repeat(100)}`, { delay: 40 }).finally(() => (stillTyping = false));
  await expect.poll(() => page.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith('cd-draft:touch-count')).map(([, v]) => v).join('')), { intervals: [50] }).toContain('steady steady');
  expect(stillTyping).toBe(true);
  const cdp = await context.newCDPSession(page);
  const crashed = page.waitForEvent('crash');
  void cdp.send('Page.crash').catch(() => undefined);
  await crashed;
  await typing.catch(() => undefined);
  const again = await context.newPage();
  await again.goto('/problems/touch-count');
  await expect(editor(again)).toContainText('steady steady');
});

test('keeps every key on a slow computer', async ({ player }) => {
  const { page, context } = await player('sam');
  await page.goto('/problems/touch-count');
  await ready(page);
  await write(page);
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.press('Delete');
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  const line = '// every one of these letters was typed on a slow computer';
  await page.keyboard.type(line, { delay: 60 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  // Once the last key is in the draft, all the others had their chance to be.
  await page.keyboard.type('!');
  await expect.poll(() => draftOf(page, 'cpp')).toContain('!');
  expect(await draftOf(page, 'cpp')).toBe(`${line}!`);
  await expect(editor(page)).toHaveText(`${line}!`);
});

test('puts a reset, another language and an earlier submission into the editor', async ({ player }) => {
  const { page } = await player('rex');
  await page.goto('/problems/touch-count');
  await ready(page);
  const language = page.getByRole('combobox', { name: 'Language' });
  await write(page);
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.insertText('// the first attempt');
  await page.getByRole('button', { name: SUBMIT }).click();
  await page.getByRole('tab', { name: 'Submissions' }).click();
  await expect(page.locator('.attempts tbody button')).toHaveCount(1, { timeout: 60_000 });

  await write(page);
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type('// the second');
  await page.getByRole('button', { name: 'Reset to the template' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Reset' }).click();
  await expect(editor(page)).toContainText('#include');
  await write(page);
  await page.keyboard.press('ControlOrMeta+Z');
  await expect(editor(page)).toHaveText('// the second');
  // In the middle of the line: what is typed must not send the cursor elsewhere.
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.type(' still');
  await expect(editor(page)).toHaveText('// still the second');

  await language.selectOption('python');
  await expect(editor(page)).toContainText('import sys');
  await write(page);
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type('# in Python');
  await language.selectOption('cpp');
  await expect(editor(page)).toHaveText('// still the second');
  await language.selectOption('python');
  await expect(editor(page)).toHaveText('# in Python');

  await page.locator('.attempts tbody button').click();
  await expect(page.getByRole('dialog').locator('.view-lines')).toHaveText('// the first attempt');
  await page.getByRole('button', { name: 'Restore this code' }).click();
  await expect(language).toHaveValue('cpp');
  await expect(editor(page)).toHaveText('// the first attempt');
  await expect.poll(() => draftOf(page, 'cpp')).toBe('// the first attempt');
  expect(await draftOf(page, 'python')).toBe('# in Python');
});

test('says at once that there is no connection, and sends nothing later on its own', async ({ player }) => {
  const { page, context } = await player('ora');
  await page.goto('/problems/touch-count');
  await ready(page);
  await expect.poll(() => page.workers().length, 'the editor has all it loads').toBeGreaterThan(0);
  const sent: string[] = [];
  page.on('request', (r) => r.method() === 'POST' && r.url().endsWith('/api/submissions') && sent.push(r.url()));
  await context.setOffline(true);
  await expect(page.getByRole('banner')).toContainText('Reconnecting');
  await page.getByRole('button', { name: SUBMIT }).click();
  await expect(page.getByRole('region', { name: 'Results' }).getByRole('alert')).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByRole('banner')).not.toContainText('Reconnecting');
  // Something that went out after the connection came back: had the submission been waiting, it would have been first.
  const tried = sent.length;
  await Promise.all([page.waitForResponse((r) => r.url().includes('/api/runs') && r.request().method() === 'POST'), page.getByRole('button', { name: /^Run/ }).first().click()]);
  expect(sent).toHaveLength(tried);
});

test('lets a dialog be used where it lies above the divider of the panes', async ({ player }) => {
  const { page } = await player('dia');
  await page.goto('/problems/touch-count');
  await page.getByRole('button', { name: 'Report a problem with this statement' }).click();
  const [divider, note] = [await page.getByRole('separator', { name: 'Resize the problem' }).boundingBox(), page.getByRole('dialog').getByRole('textbox')];
  const area = await note.boundingBox();
  await page.mouse.click(divider!.x + divider!.width / 2, area!.y + area!.height / 2);
  await expect(note).toBeFocused();
});
