import { randomBytes } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { expect, test as base, type APIRequestContext, type Page } from '@playwright/test';

/** Fails the test on any uncaught page error or unexpected console error. */
export const test = base.extend<{ watchErrors: void }>({
  watchErrors: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
      page.on('console', (m) => {
        // 4xx answers the UI handles (wrong PIN, expired session, rate limit) are logged by
        // the browser as "Failed to load resource"; they are expected in these journeys.
        if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) {
          problems.push(`console: ${m.text()}`);
        }
      });
      await use();
      expect(problems, 'browser errors').toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

export function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Thiếu biến môi trường ${name} (xem frontend/e2e/README.md).`);
  return value;
}

/** A unique tag for e-mails and titles, so runs never collide. */
export const uniq = () => `${Date.now().toString(36)}${randomBytes(2).toString('hex')}`;

/** A fresh random password for an account created by the test. */
export const newPassword = () => `E2e-${randomBytes(12).toString('base64url')}`;

/** Latest link in the e-mails sent to `to` (Django file e-mail backend). */
export async function mailLink(to: string, path: string): Promise<string> {
  const dir = env('E2E_MAIL_DIR');
  const pattern = new RegExp(`https?://[^\\s"<>]+${path}\\?token=[A-Za-z0-9_:\\-]+`, 'g');
  for (let attempt = 0; attempt < 20; attempt++) {
    const files = readdirSync(dir)
      .map((name) => join(dir, name))
      .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
    for (const file of files) {
      // Quoted-printable soft line breaks and "=3D" would split or mangle the link.
      const text = readFileSync(file, 'utf8')
        .replace(/=\r?\n/g, '')
        .replace(/=3D/g, '=');
      for (const message of text.split(/\n-{20,}\n/).reverse()) {
        if (!new RegExp(`^To: ${to.replace(/[.+]/g, '\\$&')}$`, 'mi').test(message)) continue;
        const links = message.match(pattern);
        if (links) return new URL(links[links.length - 1]).pathname + new URL(links[0]).search;
      }
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Không thấy email có đường dẫn ${path} gửi tới ${to}`);
}

export async function login(page: Page, email: string, password: string) {
  await page.goto('/dang-nhap');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await page.waitForURL(/\/(phu-huynh|giao-vien|quan-tri)/);
}

export async function logout(page: Page) {
  await page.context().clearCookies();
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
}

/** Use the `request` fixture (its own cookie jar), not page.request, or the browser gets signed in too.
 * Access token for read-only API lookups (ids, join codes) that the UI shows only as text. */
export async function apiToken(request: APIRequestContext, email: string, password: string) {
  const r = await request.post('/api/v1/auth/login', { data: { email, password } });
  expect(r.ok(), `login ${email}`).toBeTruthy();
  return ((await r.json()) as { access: string }).access;
}

export async function apiGet<T>(
  request: APIRequestContext,
  token: string,
  path: string,
): Promise<T> {
  const r = await request.get(`/api/v1${path}`, { headers: { Authorization: `Bearer ${token}` } });
  expect(r.ok(), `GET ${path} -> ${r.status()}`).toBeTruthy();
  return (await r.json()) as T;
}

/** No sideways scrolling at the current viewport. */
export async function expectNoOverflow(page: Page, where: string) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow, `horizontal overflow on ${where}`).toBeLessThanOrEqual(0);
}

/** Buttons in drawers or bottom bars differ by size; go by URL where the menu is not the subject. */
export const isNarrow = (page: Page) => (page.viewportSize()?.width ?? 1280) < 1024;
