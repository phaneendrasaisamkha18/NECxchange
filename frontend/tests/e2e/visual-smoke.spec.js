import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const screenshotsDir = path.resolve(__dirname, '../../../docs/screenshots');

fs.mkdirSync(screenshotsDir, { recursive: true });

const VIEWPORTS = [
  { name: '390', width: 390, height: 844 },
  { name: '1280', width: 1280, height: 800 },
];

async function assertZeroContrastViolations(page, label) {
  const results = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
  expect(
    results.violations,
    `Axe color-contrast violations on ${label}: ${JSON.stringify(results.violations, null, 2)}`
  ).toEqual([]);
}

test.describe('Visual & Accessibility Smoke Check (390px and 1280px)', () => {
  for (const vp of VIEWPORTS) {
    test(`captures /, /login, /hub, and /admin at ${vp.name}px with zero contrast violations`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      // 1. Welcome /
      await page.goto('/login?reset=1');
      await page.waitForSelector('h1:has-text("Student Sign In")');
      await page.goto('/');
      await page.waitForSelector('h1');
      await assertZeroContrastViolations(page, `welcome-${vp.name}`);
      await page.screenshot({
        path: path.join(screenshotsDir, `welcome-${vp.name}.png`),
        fullPage: true,
      });

      // 2. Login /login
      await page.goto('/login');
      await page.waitForSelector('h1:has-text("Student Sign In")');
      await assertZeroContrastViolations(page, `login-${vp.name}`);
      await page.screenshot({
        path: path.join(screenshotsDir, `login-${vp.name}.png`),
        fullPage: true,
      });

      // 3. Hub /hub (sign in via demo user)
      await page.getByRole('button', { name: /Karthik Reddy/i }).click();
      await page.waitForURL('**/hub');
      await page.waitForSelector('h1:has-text("Welcome, Karthik Reddy")');
      await assertZeroContrastViolations(page, `hub-${vp.name}`);
      await page.screenshot({
        path: path.join(screenshotsDir, `hub-${vp.name}.png`),
        fullPage: true,
      });

      // 4. Admin /admin (unlock with demo PIN 2026)
      await page.goto('/admin');
      const pinField = page.locator('#admin-pin');
      if (await pinField.isVisible()) {
        await pinField.fill('2026');
        await page.getByRole('button', { name: /Unlock Governance Dashboard/i }).click();
      }
      await page.waitForSelector('h1:has-text("Governance Overview & Audit Log")');
      await assertZeroContrastViolations(page, `admin-${vp.name}`);
      await page.screenshot({
        path: path.join(screenshotsDir, `admin-${vp.name}.png`),
        fullPage: true,
      });
    });
  }
});
