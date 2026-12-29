import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { test as base, expect, type Browser, type BrowserContext, type Page } from '@playwright/test';

const WEB = process.env.E2E_WEB ?? 'http://localhost:3000';
const API = process.env.E2E_API ?? 'http://localhost:4000';
const SQL = (process.env.E2E_SQL ?? 'docker compose exec -T postgres psql -U codeduel -d codeduel').split(' ');
// They sign up a dozen players and open lobbies. Real people should not meet them.
for (const url of [WEB, API]) if (!['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname)) throw new Error(`${url} is not on this computer`);
const PASSWORD = 'correct horse battery';

export const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
export const SUBMIT = /^Submit/;

/** Only for moving a day into the past. Whatever a player can do is done in the browser. */
export const sql = (query: string) => execFileSync(SQL[0]!, [...SQL.slice(1), '-v', 'ON_ERROR_STOP=1', '-At'], { input: query, encoding: 'utf8', cwd: join(__dirname, '..') }).trim();
/** Fits the 20 characters of a username, and no two runs share one. */
export const newName = (prefix: string) => `${prefix}_${randomUUID().slice(0, 8)}`;

export async function api<T>(path: string, token?: string, body?: object): Promise<T> {
  const res = await fetch(`${API}/api${path}`, {
    method: body ? 'POST' : 'GET', headers: { ...(token && { authorization: `Bearer ${token}` }), ...(body && { 'content-type': 'application/json' }) },
    ...(body && { body: JSON.stringify(body) }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${path} answered ${res.status}: ${text.slice(0, 300)}`);
  return JSON.parse(text) as T;
}
interface Session { access_token: string }
export const signUpByApi = async (username: string) => (await api<Session>('/auth/signup', undefined, { email: `${username}@example.com`, username, password: PASSWORD })).access_token;
let admin: Promise<string> | undefined;
/** The reference solution, which only the administrator can read. */
export async function solutionOf(slug: string): Promise<string> {
  admin ??= api<Session>('/auth/login', undefined, { identifier: process.env.SEED_ADMIN_EMAIL, password: process.env.SEED_ADMIN_PASSWORD }).then((s) => s.access_token);
  const { id } = await api<{ id: string }>(`/problems/${slug}`, await admin);
  return (await api<{ reference_source: string }>(`/admin/problems/${id}`, await admin)).reference_source;
}

export interface Player { page: Page; context: BrowserContext; name: string }
/** Only the running page knows that nobody is signed in. What is typed into a form before that would be lost. */
const listening = (page: Page) => expect(page.getByRole('banner').getByRole('link', { name: 'Sign in' })).toBeVisible({ timeout: 30_000 });
export async function signUp(page: Page, name: string): Promise<void> {
  if (!page.url().includes('/signup')) await page.goto('/signup');
  await listening(page);
  await page.getByLabel('Email').fill(`${name}@example.com`);
  await page.getByLabel('Username').fill(name);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.locator('form').getByRole('button', { name: 'Create account', exact: true }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/signup'));
}
export async function signIn(page: Page, identifier: string, password = PASSWORD): Promise<void> {
  if (!page.url().includes('/login')) await page.goto('/login');
  await listening(page);
  await page.getByLabel(/Email/).fill(identifier);
  await page.getByLabel('Password', { exact: true }).fill(password);
  const answer = page.waitForResponse((r) => r.url().endsWith('/api/auth/login') && r.request().method() === 'POST');
  let asked = false;
  page.on('request', (r) => { if (r.url().endsWith('/api/auth/login') && r.method() === 'POST') asked = true; });
  // A second click within half a second counts as half of a double click, and people are not that fast.
  await expect(async () => {
    if (!asked) await page.locator('form').getByRole('button', { name: 'Sign in', exact: true }).click({ timeout: 2_000 });
    expect(asked).toBe(true);
  }).toPass();
  await answer;
}

/** Puts a program where the editor keeps its drafts, as if it had been typed earlier. The page has to be opened again. */
const leaveDraft = (page: Page, scope: string, source: string) =>
  page.evaluate(([key, text]) => {
    localStorage.setItem(key!, text!);
    localStorage.setItem('cd-preferences', JSON.stringify({ ...JSON.parse(localStorage.getItem('cd-preferences') ?? '{}'), language: 'cpp' }));
  }, [`cd-draft:${scope}:cpp`, source]);
export async function haveWritten(page: Page, scope: string, source: string): Promise<void> {
  await leaveDraft(page, scope, source);
  await page.reload();
  await ready(page);
}
/** The workspace knows who is there, so it reacts to clicks. Before that the page is only a picture of itself. */
export const ready = (page: Page) => expect(page.getByRole('button', { name: SUBMIT })).toBeEnabled({ timeout: 30_000 });
/**
 * Finishes a run. The recording may be only seconds long and win at any moment, also while the page loads
 * again. A page that did not see the run live shows the result by itself instead of in a dialog.
 */
export async function finishRun(page: Page, scope: string): Promise<void> {
  const over = page.getByText(/^(You beat the recording|Solved in time|The recording was faster)$/).first();
  const send = page.getByRole('button', { name: SUBMIT });
  if (!(await over.isVisible())) {
    await leaveDraft(page, scope, await solutionOf(await slugOnScreen(page)));
    await page.reload();
    await expect(over.or(send).first()).toBeVisible({ timeout: 30_000 });
  }
  await expect(async () => {
    if (!(await over.isVisible())) await send.click({ timeout: 2_000 });
  }).toPass();
  await expect(over).toBeVisible({ timeout: 60_000 });
}
/** Makes a recording ten minutes longer than it was, so that whoever races it has time. */
export const slowDown = (where: string) => sql(`UPDATE duel_rooms SET started_at = started_at - interval '10 minutes' WHERE ${where}`);
export const editor = (page: Page) => page.locator('.pane-code .monaco-editor .view-lines').first();
/** Puts the cursor into the editor, once there is one that takes what is typed. */
export async function write(page: Page): Promise<void> {
  await editor(page).click();
  await expect(page.locator('.pane-code .monaco-editor.focused')).toBeVisible();
}
export const codeOf = (page: Page) => page.url().split('/')[4]!;
/** From the statement on screen, as nobody else can ask about a duel that is private. */
export async function slugOnScreen(page: Page): Promise<string> {
  const title = (await page.locator('.statement').getByRole('heading').first().innerText()).trim();
  const found = await api<{ items: { slug: string; title: string }[] }>(`/problems?limit=50&search=${encodeURIComponent(title)}`);
  return found.items.find((p) => p.title === title)!.slug;
}

/** How far the page can be scrolled sideways, and by what. */
export const sideways = (page: Page) => page.evaluate(() => {
  const width = document.documentElement.clientWidth;
  const extra = document.documentElement.scrollWidth - width;
  if (extra <= 0) return [];
  // Text can spill out of a box that fits, so the list alone may be empty.
  return [`${extra} px too wide`, ...[...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > width + 1).slice(0, 5).map((e) => `${e.tagName}.${e.className}`)];
});

/** `player` opens another browser with an account of its own. Every page also reports errors nobody caught. */
export const test = base.extend<{ player: (prefix: string, options?: Parameters<Browser['newContext']>[0]) => Promise<Player>; calm: void }>({
  player: async ({ browser }, use, info) => {
    const open: BrowserContext[] = [];
    const errors: string[] = [];
    await use(async (prefix, options) => {
      const context = await browser.newContext({ ...(info.project.use as object), ...options });
      open.push(context);
      const page = await context.newPage();
      page.on('pageerror', (e) => errors.push(`${prefix}: ${String(e)}`));
      const name = newName(prefix);
      await signUp(page, name);
      return { page, context, name };
    });
    await Promise.all(open.map((c) => c.close()));
    expect(errors, 'errors nobody caught').toEqual([]);
  },
  calm: [async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await use();
    expect(errors, 'errors nobody caught').toEqual([]);
  }, { auto: true }],
});
export { expect };
