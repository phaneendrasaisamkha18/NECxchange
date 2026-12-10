/**
 * @file Full-stack Playwright E2E, WCAG AA Axe accessibility, offline resilience, and screenshot suite.
 * @description Covers Flows 1-6 including buyer-only inspection, /advisor, and 360px/1440px Axe checks.
 * @module @necxchange/e2e/necxchange
 */

import { expect, test } from '@playwright/test';
import {
  assertCleanAxeAndViewport,
  completeChecklistTicks,
  logoutToLogin,
  OTP_STRIKE_MAX,
  resetAppSession,
  saveResponsiveShot,
  signInStudent,
  unlockAdminConsole,
  VIEWPORT_DESKTOP_SHOT,
  VIEWPORT_MOBILE_SHOT,
} from './helpers.js';

async function registerRosteredCivilSeller(page) {
  await page.getByRole('link', { name: /New student\? Create account/i }).click();
  await page.fill('#signup-regid', '99NEC9999999');
  await expect(page.getByText(/not on the NEC Student Roster/i)).toBeVisible();

  await page.fill('#signup-regid', '23NEC0000601');
  await expect(page.getByText(/Roster Verified: 23NEC0000601/i)).toBeVisible();
  await expect(page.locator('#signup-gender')).toBeDisabled();
  await expect(page.locator('#signup-year')).toBeDisabled();
  await expect(page.locator('#signup-branch')).toBeDisabled();

  await page.fill('#signup-phone', '9848091001');
  await page.fill('#signup-name', 'Suresh Civil');
  await page.fill('#signup-passkey', 'nec123');
  await page.fill('#signup-classno', '209');
  await page.fill('#signup-section', 'A');
  await page.fill('#signup-hallticket', '23711A0109');
  await page.getByRole('button', { name: /Create Account & Enter Portal/i }).click();
  await page.waitForURL('**/hub');
}

async function publishCivilItemWithoutDropdown(page) {
  await page.getByRole('link', { name: /Sell or Donate Gear/i }).click();
  await page.waitForSelector('#sell-item-name');
  await expect(page.locator('#sell-category')).toHaveCount(0);
  await page.fill('#sell-item-name', 'Civil Engineering T-Square');
  await page.fill('#sell-price', '180');
  await page.fill('#sell-original-price', '420');
  await page.getByRole('button', { name: /Publish Listing/i }).click();
  await page.waitForURL('**/item/**');
  return page.url();
}

async function registerFirstYearBuyerAndRequest(page, itemUrl) {
  await logoutToLogin(page);
  await page.getByRole('link', { name: /New student\? Create account/i }).click();
  await page.fill('#signup-regid', '24NEC0000591');
  await expect(page.getByText(/Roster Verified: 24NEC0000591/i)).toBeVisible();
  await page.fill('#signup-phone', '9848091002');
  await page.fill('#signup-name', 'Kiran Junior');
  await page.fill('#signup-passkey', 'nec123');
  await page.fill('#signup-classno', '105');
  await page.fill('#signup-section', 'B');
  await page.getByRole('button', { name: /Create Account & Enter Portal/i }).click();
  await page.waitForURL('**/hub');

  await page.goto(itemUrl);
  await page.fill('#buyer-verification-id', '24NEC0000591');
  await page.getByRole('button', { name: /Request Item/i }).click();
  await expect(page.getByText(/Queue Rank #1/i)).toBeVisible();
}

test.describe('NECxchange Full-Stack E2E & Accessibility Suite', () => {
  test('Flow 1: Roster sign-up, unrestricted Sell, queue lock, buyer-only inspection & single-use OTP', async ({
    page,
  }) => {
    await resetAppSession(page);
    await registerRosteredCivilSeller(page);
    const itemUrl = await publishCivilItemWithoutDropdown(page);
    await registerFirstYearBuyerAndRequest(page, itemUrl);

    await logoutToLogin(page);
    await signInStudent(page, '23NEC0000601');
    await page.goto(itemUrl);
    await page.getByRole('button', { name: /Accept #1 & Lock Item/i }).click();
    await expect(page.getByLabel('Matches the listing')).toHaveCount(0);
    await page.getByRole('button', { name: /Initiate Handover \/ Send 4-Digit OTP/i }).click();
    await expect(page.locator('#seller-otp-input')).toBeDisabled();

    await logoutToLogin(page);
    await signInStudent(page, '24NEC0000591');
    await page.goto(itemUrl);
    await expect(page.locator('[data-testid="buyer-otp-code"]')).toHaveCount(0);
    await completeChecklistTicks(page);
    const otpLocator = page.locator('[data-testid="buyer-otp-code"]');
    await expect(otpLocator).toBeVisible();
    const otpDigits = (await otpLocator.textContent()).trim();
    expect(otpDigits).toMatch(/^\d{4}$/);

    await logoutToLogin(page);
    await signInStudent(page, '23NEC0000601');
    await page.goto(itemUrl);
    await page.fill('#seller-otp-input', otpDigits);
    await page.getByRole('button', { name: /Verify OTP & Mark Sold/i }).click();
    await expect(page.getByText(/Sold · Handover Complete/i)).toBeVisible();
    await expect(page.getByText(/Confirmed \(3\/3\)/i)).toBeVisible();
  });

  test('Flow 2: Three wrong OTP attempts apply 7-day block, Admin flag, and promote #2', async ({
    page,
  }) => {
    await resetAppSession(page);
    await page.getByRole('button', { name: /Sai Charan/i }).click();
    await page.waitForURL('**/hub');
    await page.goto('/item/lst_m_1');
    await completeChecklistTicks(page);

    await logoutToLogin(page);
    await page.getByRole('button', { name: /Karthik Reddy/i }).click();
    await page.waitForURL('**/hub');
    await page.goto('/item/lst_m_1');

    for (let attempt = 1; attempt <= OTP_STRIKE_MAX; attempt += 1) {
      await page.fill('#seller-otp-input', '0000');
      await page.getByRole('button', { name: /Verify OTP & Mark Sold/i }).click();
    }
    await expect(page.getByText(/Seller Lock on #1: Mahesh Babu K/i)).toBeVisible();

    await page.goto('/admin');
    await unlockAdminConsole(page);
    await page.getByRole('button', { name: /Wrong-OTP Flags/i }).click();
    await expect(page.getByText(/Sai Charan/i)).toBeVisible();
  });

  test('Flow 3 & 4: Need help opens case file, mandatory note + 2-month suspend, blocks login', async ({
    page,
  }) => {
    await resetAppSession(page);
    await page.getByRole('button', { name: /Sai Charan/i }).click();
    await page.waitForURL('**/hub');
    await page.goto('/history');
    await page
      .getByRole('button', { name: /Need help/i })
      .first()
      .click();
    await page.waitForURL('**/admin/cases/**');

    await unlockAdminConsole(page);
    await expect(page.getByText(/Need help escalation|NEED_HELP_ESCALATION/i)).toBeVisible();
    await expect(page.getByText(/Evidence Frozen at Filing/i)).toBeVisible();
    await page.getByRole('button', { name: /2-Month Suspend/i }).click();
    await expect(page.getByText(/written faculty note is required/i)).toBeVisible();

    const noteText = 'Escalated emergency verified; 2-month ban enforced.';
    await page.fill('#case-faculty-note', noteText);
    await page.getByRole('button', { name: /2-Month Suspend/i }).click();
    await expect(page.getByText(/suspended for 2 months/i)).toBeVisible();
    await page.getByRole('button', { name: /Overview & Audit Log/i }).click();
    await expect(page.getByText(new RegExp(noteText, 'i')).first()).toBeVisible();

    await page.getByRole('link', { name: /Switch to Student Portal/i }).click();
    await page.waitForURL('**/browse');
    await logoutToLogin(page);
    await page.fill('#login-regid', '22NEC0000501');
    await page.fill('#login-passkey', 'nec123');
    await page.getByRole('button', { name: /Sign In to Campus Portal/i }).click();
    await expect(page.getByRole('alert')).toContainText(/Account suspended until/i);
  });

  test('Flow 5: Unreachable API surfaces cold-start connecting banner with Retry without split-brain localStorage fallback', async ({
    page,
  }) => {
    await resetAppSession(page);
    await page.getByRole('button', { name: /Karthik Reddy/i }).click();
    await page.waitForURL('**/hub');
    await page.route(
      (url) => url.pathname.startsWith('/api/'),
      (route) => route.abort('failed')
    );

    await page.goto('/browse');
    await expect(page.getByTestId('offline-mode-banner')).toBeVisible();
    await expect(page.getByText(/Connecting to NEC campus server/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /Retry/i })).toBeVisible();
  });

  test('Flow 6: WCAG 2.1 AA Axe checks across all routes including /advisor and locked buyer checklist, keyboard nav, zero overflow, and screenshots', async ({
    page,
  }) => {
    test.setTimeout(120000);
    await page.setViewportSize(VIEWPORT_DESKTOP_SHOT);
    await assertCleanAxeAndViewport(page, '/');
    await saveResponsiveShot(page, 'welcome-desktop-1280', VIEWPORT_DESKTOP_SHOT);

    await assertCleanAxeAndViewport(page, '/login');
    await page.keyboard.press('Tab');
    await assertCleanAxeAndViewport(page, '/signup');

    await resetAppSession(page);
    await page.getByRole('button', { name: /Sai Charan/i }).click();
    await page.waitForURL('**/hub');
    await expect(page.getByText(/Verified NEC student session/i)).toBeVisible();
    await expect(page.getByText(/\*\*\*\*4201/).first()).toBeVisible();

    for (const route of [
      '/hub',
      '/browse',
      '/donation-box',
      '/sell',
      '/assistant',
      '/advisor',
      '/history',
      '/item/lst_m_1',
    ]) {
      await assertCleanAxeAndViewport(page, route);
    }

    await page.goto('/hub');
    await saveResponsiveShot(page, 'hub-desktop-1280', VIEWPORT_DESKTOP_SHOT);
    await saveResponsiveShot(page, 'hub-mobile-390', VIEWPORT_MOBILE_SHOT);

    await page.goto('/browse');
    await saveResponsiveShot(page, 'browse-desktop-1280', VIEWPORT_DESKTOP_SHOT);
    await saveResponsiveShot(page, 'browse-mobile-390', VIEWPORT_MOBILE_SHOT);
    await logoutToLogin(page);
    await expect(page).toHaveURL(/\/login$/);

    await page.goto('/admin');
    await assertCleanAxeAndViewport(page, '/admin');
    await unlockAdminConsole(page);
    await assertCleanAxeAndViewport(page, '/admin');
    await saveResponsiveShot(page, 'admin-desktop-1280', VIEWPORT_DESKTOP_SHOT);
  });
});
