import React from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LOCK_TIMEOUT_MS } from '../../src/lib/constants';
import * as services from '../../src/services';
import { readDb, resetDbToSeed, writeDb } from '../../src/services/storage';
import { AppProvider } from '../../src/state/AppContext';
import { SignUpScreen } from '../../src/ui/screens/SignUpScreen';

describe('NECxchange Governance & Workflow Rules', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetDbToSeed(true);
    cleanup();
  });

  it('Rule 1: Roster-only sign-up rejects unlisted IDs, supports CSV upload, and locks fields from roster', async () => {
    const unlisted = await services.signUp({
      regId: '99NEC9999999',
      phone: '9848099999',
      passkey: 'test123',
      fullName: 'Unlisted Student',
      gender: 'Male',
      year: '1st',
      branch: 'CSE',
      block: 'A-Block',
      classNo: '101',
      section: 'A',
    });
    expect(unlisted.ok).toBe(false);
    expect(unlisted.error).toMatch(/roster/i);

    const csvRes = await services.uploadRosterCsv({
      adminVerified: true,
      csvText: 'RegId,Gender,Year,Branch\n24NEC0000888,Female,2nd,AIML',
    });
    expect(csvRes.ok).toBe(true);
    expect(csvRes.data.addedCount).toBe(1);

    // Client tries to spoof gender/year/branch, service enforces roster values
    const listedRes = await services.signUp({
      regId: '24NEC0000888',
      phone: '9848088888',
      passkey: 'test123',
      fullName: 'Tejaswini K',
      gender: 'Male',
      year: '4th',
      branch: 'Civil',
      block: 'B-Block',
      classNo: '202',
      section: 'B',
    });
    expect(listedRes.ok).toBe(true);
    expect(listedRes.data.user.gender).toBe('Female');
    expect(listedRes.data.user.year).toBe('2nd');
    expect(listedRes.data.user.branch).toBe('AIML');

    // UI locks Gender, Year & Branch and auto-fills from roster lookup
    render(
      <MemoryRouter>
        <AppProvider>
          <SignUpScreen />
        </AppProvider>
      </MemoryRouter>
    );

    const regInput = await screen.findByLabelText(/Registration ID/i);
    fireEvent.change(regInput, { target: { value: '24NEC0000591' } });

    await waitFor(() => {
      expect(screen.getByText(/Roster Verified: 24NEC0000591/i)).toBeTruthy();
    });

    const genderSelect = screen.getByLabelText(/Gender Portal/i);
    const yearSelect = screen.getByLabelText(/Academic Year/i);
    const branchSelect = screen.getByLabelText(/Branch/i);

    expect(genderSelect.disabled).toBe(true);
    expect(yearSelect.disabled).toBe(true);
    expect(branchSelect.disabled).toBe(true);
    expect(genderSelect.value).toBe('Male');
    expect(yearSelect.value).toBe('1st');
    expect(branchSelect.value).toBe('CSE');
  });

  it('Rule 2: Inspection checklist must be confirmed by both seller and buyer before OTP succeeds and is saved on summary', async () => {
    const blockedAttempt = await services.verifyOtp('usr_m_seller', {
      listingId: 'lst_m_1',
      otp: '4829',
    });
    expect(blockedAttempt.ok).toBe(false);
    expect(blockedAttempt.error).toMatch(/inspection checklist/i);

    const sellerCheck = await services.submitInspection('usr_m_seller', {
      listingId: 'lst_m_1',
      checks: { matchesPhoto: true, working: true, noDamage: true },
    });
    expect(sellerCheck.ok).toBe(true);
    expect(sellerCheck.data.bothConfirmed).toBe(false);

    const stillBlocked = await services.verifyOtp('usr_m_seller', {
      listingId: 'lst_m_1',
      otp: '4829',
    });
    expect(stillBlocked.ok).toBe(false);
    expect(stillBlocked.error).toMatch(/inspection checklist/i);

    const buyerCheck = await services.submitInspection('usr_m_buyer1', {
      listingId: 'lst_m_1',
      checks: { matchesPhoto: true, working: true, noDamage: true },
    });
    expect(buyerCheck.ok).toBe(true);
    expect(buyerCheck.data.bothConfirmed).toBe(true);

    const verified = await services.verifyOtp('usr_m_seller', {
      listingId: 'lst_m_1',
      otp: '4829',
    });
    expect(verified.ok).toBe(true);
    expect(verified.data.outcome).toBe('completed');
    expect(verified.data.listing.status).toBe('Sold');
    expect(verified.data.listing.inspection.seller.confirmedAt).toBeTruthy();
    expect(verified.data.listing.inspection.buyer.confirmedAt).toBeTruthy();
  });

  it('Rule 7: 48-hour lock timeout auto-releases locked listing to #2 with no penalty and logs audit event', async () => {
    const db = readDb();
    const lockedListing = db.listings.find((row) => row.id === 'lst_m_1');
    lockedListing.lockedAt = new Date(Date.now() - LOCK_TIMEOUT_MS - 60 * 1000).toISOString();
    writeDb(db);

    const sweep = await services.runLockTimeoutSweep();
    expect(sweep.ok).toBe(true);
    expect(sweep.data.released).toBe(true);

    const after = readDb();
    const updatedListing = after.listings.find((row) => row.id === 'lst_m_1');
    const firstBuyer = after.users.find((usr) => usr.id === 'usr_m_buyer1');
    const oldReq = after.requests.find((req) => req.id === 'req_m_1');
    const secondReq = after.requests.find((req) => req.id === 'req_m_2');

    expect(oldReq.status).toBe('expired');
    expect(firstBuyer.requestBlockedUntil).toBeNull();
    expect(firstBuyer.suspendedUntil).toBeNull();
    expect(secondReq.status).toBe('locked');
    expect(updatedListing.lockedBuyerId).toBe('usr_m_buyer2');

    const auditEntry = after.auditEvents.find(
      (ev) => ev.eventType === 'LOCK_TIMEOUT_48H' && ev.listingId === 'lst_m_1'
    );
    expect(auditEntry).toBeTruthy();
  });

  it('Rules 4 & 5: Resolve and Suspend reject blank notes and store mandatory note in case file and audit log', async () => {
    const blankResolve = await services.resolveReport({
      adminVerified: true,
      reportId: 'rep_2',
      note: '   ',
    });
    expect(blankResolve.ok).toBe(false);
    expect(blankResolve.error).toMatch(/note/i);

    const blankSuspend = await services.suspendUser({
      adminVerified: true,
      userId: 'usr_m_senior2',
      reportId: 'rep_1',
      note: '',
    });
    expect(blankSuspend.ok).toBe(false);
    expect(blankSuspend.error).toMatch(/note/i);

    const resolved = await services.resolveReport({
      adminVerified: true,
      reportId: 'rep_2',
      note: 'Counselled student to reschedule via portal chat.',
    });
    expect(resolved.ok).toBe(true);

    const caseRes = await services.getReportCaseFile({ adminVerified: true, reportId: 'rep_2' });
    expect(caseRes.ok).toBe(true);
    expect(caseRes.data.report.resolutionNote).toBe(
      'Counselled student to reschedule via portal chat.'
    );
    expect(caseRes.data.report.evidenceSnapshot).toBeTruthy();
    expect(caseRes.data.report.urgencyReasons.length).toBeGreaterThan(0);

    const suspended = await services.suspendUser({
      adminVerified: true,
      userId: 'usr_m_senior2',
      reportId: 'rep_1',
      note: 'Verified coercion threat at campus library.',
    });
    expect(suspended.ok).toBe(true);

    const auditRes = await services.getAuditEvents({ adminVerified: true });
    expect(
      auditRes.data.events.some(
        (ev) =>
          ev.eventType === 'USER_SUSPENDED_2M' &&
          ev.note.includes('Verified coercion threat at campus library.')
      )
    ).toBe(true);
  });

  it('Rule 13: Need help files a High-urgency report with frozen order evidence attached', async () => {
    const helpRes = await services.requestHelpOnLockedMeetup('usr_m_buyer1', {
      listingId: 'lst_m_1',
    });
    expect(helpRes.ok).toBe(true);
    expect(helpRes.data.report.urgency).toBe('High');
    expect(helpRes.data.report.listingId).toBe('lst_m_1');
    expect(helpRes.data.report.evidenceSnapshot.listingId).toBe('lst_m_1');
    expect(helpRes.data.report.urgencyReasons[0].code).toBe('NEED_HELP_ESCALATION');

    const caseFile = await services.getReportCaseFile({
      adminVerified: true,
      reportId: helpRes.data.report.id,
    });
    expect(caseFile.ok).toBe(true);
    expect(caseFile.data.timeline.length).toBeGreaterThan(0);
    expect(caseFile.data.report.evidenceSnapshot.meetUpSpot).toBe('Library');
  });

  it('characterizes passkey reset OTP request, verification, validation errors, and login after reset', async () => {
    const unknown = await services.requestOtpForReset({
      regId: '24NEC0009999',
      phone: '9999999999',
    });
    expect(unknown.ok).toBe(false);
    expect(unknown.error).toMatch(/No student record matched/i);

    const otpReq = await services.requestOtpForReset({
      regId: '22NEC0000501',
      phone: '9848011001',
    });
    expect(otpReq.ok).toBe(true);

    const wrongVerify = await services.verifyResetOtp({ regId: '22NEC0000501', otp: '0000' });
    expect(wrongVerify.ok).toBe(false);
    expect(wrongVerify.error).toMatch(/Incorrect 4-digit reset OTP/i);

    const okVerify = await services.verifyResetOtp({
      regId: '22NEC0000501',
      otp: otpReq.data.demoOtp,
    });
    expect(okVerify.ok).toBe(true);

    const shortPass = await services.resetPasskey({
      regId: '22NEC0000501',
      otp: otpReq.data.demoOtp,
      newPasskey: '12',
    });
    expect(shortPass.ok).toBe(false);

    const doneReset = await services.resetPasskey({
      regId: '22NEC0000501',
      otp: otpReq.data.demoOtp,
      newPasskey: 'newpass99',
    });
    expect(doneReset.ok).toBe(true);

    const relogin = await services.login({ regId: '22NEC0000501', passkey: 'newpass99' });
    expect(relogin.ok).toBe(true);

    const guide = await services.askAssistant('usr_m_buyer1', {
      query: 'How does OTP handover work?',
    });
    expect(guide.ok).toBe(true);
    expect(guide.data.reply).toContain('Queue & OTP rules');

    const wrongOtp = await services.verifyOtp('usr_m_seller', {
      listingId: 'lst_m_1',
      otp: '9999',
    });
    expect(wrongOtp.ok).toBe(false);
  });
});
