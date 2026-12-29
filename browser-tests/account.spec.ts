import { expect, newName, signIn, signUp, test } from './support';

test('signs up, stays signed in over a reload, signs out and in again', async ({ page }) => {
  const name = newName('sam');
  await page.goto('/');
  await page.getByRole('main').getByRole('link', { name: 'Create an account' }).click();
  await page.waitForURL(/\/signup/);
  await signUp(page, name);
  const bar = page.getByRole('banner');
  await expect(bar).toContainText(name);
  await page.reload();
  await expect(bar).toContainText(name);

  await bar.getByRole('button', { name: new RegExp(name) }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(bar.getByRole('link', { name: 'Sign in' })).toBeVisible();

  await signIn(page, name, 'not the password');
  await expect(page.getByRole('alert').filter({ hasText: /password/i })).toBeVisible();
  await signIn(page, name);
  await expect(bar).toContainText(name);
});

test('brings a visitor back to where they were going', async ({ page }) => {
  await page.goto('/problems/touch-count');
  await page.getByRole('link', { name: 'Create an account to run it' }).first().click();
  await page.waitForURL(/\/signup\?next=/);
  await signUp(page, newName('tia'));
  await expect(page).toHaveURL(/\/problems\/touch-count$/);
});
