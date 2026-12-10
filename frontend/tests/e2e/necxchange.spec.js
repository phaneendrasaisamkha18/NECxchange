import { expect, test } from '@playwright/test';

async function resetApp(page) {
  await page.goto('/login?reset=1');
  await page.waitForSelector('h1:has-text("Student Sign In")');
}

async function logoutToLogin(page) {
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.waitForSelector('h1:has-text("Student Sign In")');
}

test.describe('NECxchange End-to-End Governance & Marketplace Flows', () => {
  test('Flow 1: Roster sign-up, senior listing, FIFO request, #1 lock, dual inspection, and OTP handover success', async ({
    page,
  }) => {
    await resetApp(page);

    // 1. Go to Sign Up and verify unlisted ID is rejected
    await page.getByRole('link', { name: /New student\? Create account/i }).click();
    await page.fill('#signup-regid', '99NEC9999999');
    await expect(page.getByText(/not on the NEC Student Roster/i)).toBeVisible();

    // 2. Sign up as rostered 2nd Year Male Civil student (23NEC0000601)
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
    await expect(page.getByRole('heading', { name: /Welcome, Suresh Civil/i })).toBeVisible();

    // 3. Publish a new listing
    await page.getByRole('link', { name: /Sell or Donate Gear/i }).click();
    await page.fill('#sell-item-name', 'Civil Engineering T-Square');
    await page.fill('#sell-price', '180');
    await page.fill('#sell-original-price', '420');
    await page.getByRole('button', { name: /Publish Listing/i }).click();

    await page.waitForURL('**/item/**');
    const itemUrl = page.url();
    await expect(page.getByRole('heading', { name: 'Civil Engineering T-Square' })).toBeVisible();

    // 4. Sign out and sign up rostered 1st Year Male buyer (24NEC0000591)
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

    // 5. Browse and request the T-Square
    await page.goto('/browse');
    await page.getByRole('link', { name: /Civil Engineering T-Square/i }).click();
    await page.fill('#buyer-verification-id', '24NEC0000591');
    await page.getByRole('button', { name: /Request Item/i }).click();
    await expect(page.getByText(/QUEUE RANK #1/i)).toBeVisible();

    // 6. Seller accepts #1, ticks seller inspection, and sends OTP
    await logoutToLogin(page);
    await page.fill('#login-regid', '23NEC0000601');
    await page.fill('#login-passkey', 'nec123');
    await page.getByRole('button', { name: /Sign In to Campus Portal/i }).click();
    await page.waitForURL('**/hub');

    await page.goto(itemUrl);
    await page.getByRole('button', { name: /Accept #1 & Lock Item/i }).click();
    await expect(page.getByText(/Seller Lock on #1: Kiran Junior/i)).toBeVisible();

    await page.getByLabel('Matches the listing').check();
    await page.getByLabel('Parts and accessories complete').check();
    await page.getByLabel('Physical condition acceptable').check();
    await page.getByRole('button', { name: /Confirm Buyer Inspection/i }).click();
    await expect(page.getByText(/Your \(seller\) inspection is confirmed/i)).toBeVisible();

    await page.getByRole('button', { name: /Initiate Handover \/ Send 4-Digit OTP/i }).click();
    await expect(page.getByText(/Both Seller and Buyer must confirm/i)).toBeVisible();
    await expect(page.locator('#seller-otp-input')).toBeDisabled();

    // 7. Buyer reads OTP from banner, ticks buyer inspection
    await logoutToLogin(page);
    await page.fill('#login-regid', '24NEC0000591');
    await page.fill('#login-passkey', 'nec123');
    await page.getByRole('button', { name: /Sign In to Campus Portal/i }).click();
    await page.waitForURL('**/hub');

    await page.goto(itemUrl);
    const otpDigits = (await page.locator('text=/^\\d{4}$/').first().textContent()).trim();

    await page.getByLabel('Matches photo').check();
    await page.getByLabel('Working').check();
    await page.getByLabel('No damage').check();
    await page.getByRole('button', { name: /Confirm Buyer Inspection/i }).click();
    await expect(page.getByText(/READY FOR OTP/i)).toBeVisible();

    // 8. Seller enters OTP and verifies completion + summary
    await logoutToLogin(page);
    await page.fill('#login-regid', '23NEC0000601');
    await page.fill('#login-passkey', 'nec123');
    await page.getByRole('button', { name: /Sign In to Campus Portal/i }).click();
    await page.waitForURL('**/hub');

    await page.goto(itemUrl);
    await page.fill('#seller-otp-input', otpDigits);
    await page.getByRole('button', { name: /Verify OTP & Mark Sold/i }).click();

    await expect(page.getByText(/Handover Summary · Verified OTP/i)).toBeVisible();
    await expect(page.getByText(/BOTH PARTIES VERIFIED/i)).toBeVisible();
  });

  test('Flow 2: Three wrong OTP attempts apply 7-day block, Admin flag, and promote #2', async ({
    page,
  }) => {
    await resetApp(page);

    // Locked buyer Sai Charan confirms inspection on lst_m_1
    await page.getByRole('button', { name: /Sai Charan/i }).click();
    await page.waitForURL('**/hub');
    await page.goto('/item/lst_m_1');
    await page.getByLabel('Matches photo').check();
    await page.getByLabel('Working').check();
    await page.getByLabel('No damage').check();
    await page.getByRole('button', { name: /Confirm Buyer Inspection/i }).click();

    // Seller Karthik Reddy confirms inspection and enters 3 wrong OTPs
    await logoutToLogin(page);
    await page.getByRole('button', { name: /Karthik Reddy/i }).click();
    await page.waitForURL('**/hub');
    await page.goto('/item/lst_m_1');

    await page.getByLabel('Matches the listing').check();
    await page.getByLabel('Parts and accessories complete').check();
    await page.getByLabel('Physical condition acceptable').check();
    await page.getByRole('button', { name: /Confirm Buyer Inspection/i }).click();

    for (let attempt = 1; attempt <= 3; attempt += 1) {
      await page.fill('#seller-otp-input', '0000');
      await page.getByRole('button', { name: /Verify OTP & Mark Sold/i }).click();
      if (attempt < 3) {
        await expect(page.getByText(/Incorrect OTP/i)).toBeVisible();
      }
    }

    await expect(page.getByText(/3 wrong OTP attempts recorded/i)).toBeVisible();
    await expect(page.getByText(/Seller Lock on #1: Mahesh Babu K/i)).toBeVisible();

    // Admin checks Wrong-OTP Flags tab
    await page.goto('/admin');
    await page.fill('#admin-pin', process.env.E2E_ADMIN_PIN || 'test-faculty-9481');
    await page.getByRole('button', { name: /Unlock Faculty Portal/i }).click();
    await page.getByRole('button', { name: /Wrong-OTP Flags/i }).click();
    await expect(page.getByText(/Sai Charan/i)).toBeVisible();
  });

  test('Flow 3 & Flow 4: Need help opens case file, mandatory note + 2-month suspend, and suspended login blocked', async ({
    page,
  }) => {
    await resetApp(page);

    // Buyer Sai Charan clicks Need help on locked meet-up in History
    await page.getByRole('button', { name: /Sai Charan/i }).click();
    await page.waitForURL('**/hub');
    await page.goto('/history');

    await page
      .getByRole('button', { name: /Need help/i })
      .first()
      .click();
    await page.waitForURL('**/admin/cases/**');

    // Unlock Admin PIN to inspect Case File
    await page.fill('#admin-pin', process.env.E2E_ADMIN_PIN || 'test-faculty-9481');
    await page.getByRole('button', { name: /Unlock Faculty Portal/i }).click();

    await expect(page.getByText(/NEED_HELP_ESCALATION/i)).toBeVisible();
    await expect(page.getByText(/Evidence Frozen at Filing/i)).toBeVisible();

    // Attempting Suspend without a written note fails validation
    await page.getByRole('button', { name: /2-Month Suspend/i }).click();
    await expect(page.getByText(/written faculty note is required/i)).toBeVisible();

    // Submit Suspend with mandatory written note
    const noteText = 'Escalated emergency verified; 2-month ban enforced.';
    await page.fill('#case-faculty-note', noteText);
    await page.getByRole('button', { name: /2-Month Suspend/i }).click();

    await expect(page.getByText(/suspended for 2 months/i)).toBeVisible();
    await expect(page.getByText(noteText, { exact: true })).toBeVisible();

    // Verify note also shows in Governance & Enforcement Audit Log
    await page.getByRole('button', { name: /Overview & Audit Log/i }).click();
    await expect(page.getByText(new RegExp(noteText, 'i'))).toBeVisible();

    // Flow 4: Sign out current session, then attempt login with suspended seller (22NEC0000501 / nec123)
    await page.getByRole('link', { name: /Switch to Student Portal/i }).click();
    await page.waitForURL('**/hub');
    await logoutToLogin(page);
    await page.fill('#login-regid', '22NEC0000501');
    await page.fill('#login-passkey', 'nec123');
    await page.getByRole('button', { name: /Sign In to Campus Portal/i }).click();

    await expect(page.getByRole('alert')).toContainText(/Account suspended until/i);
  });
});
