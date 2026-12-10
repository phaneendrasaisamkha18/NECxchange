/**
 * @file Reusable E2E helpers, WCAG Axe assertions, viewport overflow checks, and screenshots.
 * @description Keeps Playwright specs modular under ESLint line and complexity caps.
 * @module @necxchange/e2e/helpers
 */

import fs from 'node:fs';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect } from '@playwright/test';

export const VIEWPORT_MOBILE_NARROW = { width: 360, height: 800 };
export const VIEWPORT_MOBILE_SHOT = { width: 390, height: 844 };
export const VIEWPORT_DESKTOP_WIDE = { width: 1440, height: 900 };
export const VIEWPORT_DESKTOP_SHOT = { width: 1280, height: 800 };
export const OTP_STRIKE_MAX = 3;
export const SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs', 'screenshots');

export async function resetAppSession(page) {
  const apiUrl = 'http://127.0.0.1:4174/api';
  const pin = process.env.E2E_ADMIN_PIN || 'test-faculty-9481';
  const unlockRes = await page.request.post(`${apiUrl}/admin/unlock`, { data: { pin } });
  const unlockBody = await unlockRes.json();
  const adminToken = unlockBody?.data?.adminToken || '';
  await page.request.post(`${apiUrl}/demo/reset`, {
    headers: { 'x-admin-token': adminToken },
    data: {},
  });
  await page.goto('/login');
  await page.evaluate(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });
  await page.reload();
  await page.waitForSelector('h1:has-text("Student Sign In")');
}

export async function logoutToLogin(page) {
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await page.waitForSelector('h1:has-text("Student Sign In")');
}

export async function signInStudent(page, regId, passkey = 'nec123') {
  await page.fill('#login-regid', regId);
  await page.fill('#login-passkey', passkey);
  await page.getByRole('button', { name: /Sign In to Campus Portal/i }).click();
  await page.waitForURL('**/hub');
}

export async function unlockAdminConsole(
  page,
  pin = process.env.E2E_ADMIN_PIN || 'test-faculty-9481'
) {
  await page.fill('#admin-pin', pin);
  await page.getByRole('button', { name: /Unlock Faculty Portal/i }).click();
}

export async function completeChecklistTicks(page) {
  await page.getByLabel('Matches the listing').check();
  await page.getByLabel('Parts and accessories complete').check();
  await page.getByLabel('Physical condition acceptable').check();
  await page.getByRole('button', { name: /Confirm Buyer Inspection/i }).click();
}

export async function assertCleanAxeAndViewport(page, routePath) {
  await page.goto(routePath);
  await page.locator('h1').first().waitFor({ state: 'visible' });
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(results.violations, `Axe violations on ${routePath}`).toEqual([]);

  await page.setViewportSize(VIEWPORT_MOBILE_NARROW);
  const mobileOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  expect(mobileOverflow, `Horizontal overflow at 360px on ${routePath}`).toBe(false);

  await page.setViewportSize(VIEWPORT_DESKTOP_WIDE);
  const desktopOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  expect(desktopOverflow, `Horizontal overflow at 1440px on ${routePath}`).toBe(false);
}

export async function saveResponsiveShot(page, name, viewport) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  await page.setViewportSize(viewport);
  await page.locator('h1').first().waitFor({ state: 'visible' });
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${name}.png`), fullPage: false });
}
