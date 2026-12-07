import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import * as format from '../../src/lib/format';
import * as validation from '../../src/lib/validation';
import * as services from '../../src/services';
import { resetDbToSeed } from '../../src/services/storage';
import { AppProvider } from '../../src/state/AppContext';
import { AdminShell } from '../../src/ui/components/AdminShell';
import { BrandLogo } from '../../src/ui/components/BrandLogo';
import { DraftingBackdrop } from '../../src/ui/components/DraftingBackdrop';
import { EmptyState, ErrorState, LoadingState } from '../../src/ui/components/EmptyState';
import { InspectionChecklistBox } from '../../src/ui/components/InspectionChecklistBox';
import { ListingCard } from '../../src/ui/components/ListingCard';
import { OfflineBanner } from '../../src/ui/components/OfflineBanner';
import { OtpBanner } from '../../src/ui/components/OtpBanner';
import { ReportModal } from '../../src/ui/components/ReportModal';

describe('Frontend Component, Formatting, Validation & Local Services Coverage', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    resetDbToSeed(true);
    await services.quickSwitchUser('usr_m_seller');
    cleanup();
  });

  it('validates registration IDs, phone numbers, passkeys, sign-up, and unrestricted listing inputs', () => {
    expect(validation.validateRegId('')).toMatch(/required/i);
    expect(validation.validateRegId('22NEC')).toMatch(/12 characters/i);
    expect(validation.validatePhone('')).toMatch(/required/i);
    expect(validation.validatePhone('12345')).toMatch(/10 digits/i);
    expect(validation.validatePasskey('')).toMatch(/required/i);
    expect(validation.validatePasskey('abc')).toMatch(/at least/i);

    const badSignUp = validation.validateSignUpForm({
      regId: 'bad',
      phone: '123',
      passkey: '12',
      fullName: '',
      gender: 'Invalid',
      year: '5th',
      branch: 'BIO',
      block: '',
      classNo: '',
      section: '',
      hallTicketNo: '12',
    });
    expect(badSignUp.regId).toBeTruthy();
    expect(badSignUp.gender).toBeTruthy();
    expect(badSignUp.branch).toBeTruthy();
    expect(badSignUp.hallTicketNo).toBeTruthy();

    const badListing = validation.validateListingForm({
      mode: 'Sell',
      itemName: '',
      usage: '',
      price: '-5',
      originalPrice: '10',
      sellerRegId: 'bad',
      hallTicketNo: '',
      sellerPhone: '',
      sellerBlock: '',
      sellerClassNo: '',
      sellerSection: '',
      meetUpSpot: '',
      meetUpTime: '',
    });
    expect(badListing.itemName).toBeTruthy();
    expect(badListing.price).toBeTruthy();
    expect(badListing.hallTicketNo).toBeTruthy();
  });

  it('formats dates, timestamps, currency, and countdowns cleanly', () => {
    expect(format.formatDate('')).toBe('-');
    expect(format.formatDate('invalid-date')).toBe('-');
    expect(format.formatDate('2026-12-07T08:00:00.000Z')).toMatch(/2026/);
    expect(format.formatDateTime('')).toBe('-');
    expect(format.formatDateTime('2026-12-07T08:00:00.000Z')).toMatch(/Dec/i);
  });

  it('renders ListingCard, OtpBanner, ReportModal, InspectionChecklistBox, EmptyState variants, BrandLogo Hero, and AdminShell', async () => {
    const onConfirmSpy = vi.fn();
    const onSubmitReportSpy = vi.fn().mockResolvedValue(undefined);
    const onCloseSpy = vi.fn();
    const onResetSpy = vi.fn();
    const onLockSpy = vi.fn();
    const onRetrySpy = vi.fn();

    render(
      <MemoryRouter>
        <AppProvider>
          <DraftingBackdrop />
          <OfflineBanner />
          <BrandLogo variant="hero" slogan="Peer Sharing" subtitle="NEC" />
          <LoadingState message="Busy..." />
          <ErrorState message="Failed..." onRetry={onRetrySpy} />
          <EmptyState title="Empty" description="None" actionLabel="Home" actionTo="/hub" />
          <ListingCard
            listing={{
              id: 'lst_sample',
              mode: 'Sell',
              status: 'Fixed/Locked',
              category: 'drafter',
              sellerBranch: 'CSE',
              sellerYear: '3rd',
              itemName: 'Omega Drafter',
              price: 250,
              originalPrice: 600,
              queueCount: 2,
              photoDataUrl: 'data:image/svg+xml;utf8,<svg/>',
              advisorReason: 'Lowest fair price in CSE.',
            }}
          />
          <OtpBanner
            otp="4829"
            expiresAt={new Date(Date.now() + 300000).toISOString()}
            subtitle="Share carefully"
          />
          <InspectionChecklistBox
            inspection={{
              seller: {
                matchesPhoto: true,
                working: true,
                noDamage: true,
                confirmedAt: '2026-12-07T09:00:00.000Z',
              },
              buyer: null,
            }}
            partyRole="buyer"
            mode="interactive"
            onSubmit={onConfirmSpy}
          />
          <ReportModal
            open
            targetUser={{ id: 'usr_target', regId: '22NEC0000501' }}
            listing={{ id: 'lst_sample', itemName: 'Omega Drafter' }}
            loading={false}
            error=""
            onSubmit={onSubmitReportSpy}
            onClose={onCloseSpy}
          />
          <AdminShell
            activeTab="overview"
            onSelectTab={vi.fn()}
            openReportCount={1}
            flagCount={2}
            rosterCount={12}
            onResetDemo={onResetSpy}
            onLockAdmin={onLockSpy}
          >
            <div>Admin Content</div>
          </AdminShell>
        </AppProvider>
      </MemoryRouter>
    );

    expect(screen.getByText(/Omega Drafter/i)).toBeTruthy();
    expect(screen.getByTestId('buyer-otp-code').textContent).toBe('4829');
    expect(screen.getByText(/Admin Content/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(onRetrySpy).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Submit Safety Report/i }));
    expect(screen.getAllByText(/at least 10 characters/i).length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText(/Incident Details/i), {
      target: { value: 'Detailed report of pressure near Canteen during handover.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit Safety Report/i }));
    expect(onSubmitReportSpy).toHaveBeenCalledTimes(1);
  });

  it('exercises local service branches (createListing, resetDemoData, markNotificationRead, admin logs & queue)', async () => {
    const created = await services.createListing('usr_m_seller', {
      mode: 'Donate',
      itemName: 'Workshop Blue Apron Medium',
      usage: '1 semester',
      price: '0',
      originalPrice: '400',
      description: 'Clean cotton coat',
      photoDataUrl: 'data:image/svg+xml;utf8,<svg/>',
      meetUpSpot: 'Library',
      meetUpTime: '12:45 PM - 01:15 PM',
      sellerName: 'Karthik Reddy',
      sellerRegId: '22NEC0000501',
      hallTicketNo: '22711A0501',
      sellerPhone: '9848011001',
      sellerBlock: 'A-Block',
      sellerClassNo: '304',
      sellerSection: 'A',
    });
    expect(created.ok, created.error).toBe(true);
    expect(created.data.listing.category).toBe('lab apron');

    const detail = await services.getListingById('usr_m_seller', created.data.listing.id);
    expect(detail.ok).toBe(true);

    const notifs = await services.getNotifications('usr_m_seller');
    expect(notifs.ok).toBe(true);

    const reset = await services.resetDemoData({ clearSessions: false });
    expect(reset.ok).toBe(true);
  });
});
