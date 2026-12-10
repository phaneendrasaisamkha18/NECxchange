import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AUDIT_EVENT_LABELS, formatPersonName, mapAuditEventLabel } from '../../src/lib/format';
import * as services from '../../src/services';
import { resetDbToSeed } from '../../src/services/storage';
import { AppProvider } from '../../src/state/AppContext';
import { AdminPinGate } from '../../src/ui/screens/admin/AdminAuthAndModal';
import { ListingsHistoryTab } from '../../src/ui/screens/history/HistoryListingsAndAlerts';
import { HistoryRequestsTab } from '../../src/ui/screens/history/HistoryRequestsTab';
import { HubScreen } from '../../src/ui/screens/HubScreen';
import { LoginScreen } from '../../src/ui/screens/LoginScreen';
import { WelcomeScreen } from '../../src/ui/screens/WelcomeScreen';

describe('Step 4 UI/UX Overhaul Verification Suite', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetDbToSeed(true);
    cleanup();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('formats person names into clean Title Case without mutating callers', () => {
    expect(formatPersonName('  KARTHIK   REDDY ')).toBe('Karthik Reddy');
    expect(formatPersonName('k.   ravi')).toBe('K. Ravi');
    expect(formatPersonName("mary-jane o'brien")).toBe("Mary-Jane O'Brien");
    expect(formatPersonName('')).toBe('');
    expect(formatPersonName(null)).toBe('');
  });

  it('maps every audit event constant and unknown fallback cleanly with zero raw UPPER_SNAKE_CASE', () => {
    for (const [code, expected] of Object.entries(AUDIT_EVENT_LABELS)) {
      const label = mapAuditEventLabel(code);
      expect(label).toBe(expected);
      expect(label).not.toMatch(/^[A-Z0-9_]+$/);
    }
    expect(mapAuditEventLabel('CUSTOM_AUDIT_FLAG')).toBe('Custom audit flag');
    expect(mapAuditEventLabel('')).toBe('System Event');
  });

  it('renders WelcomeScreen cleanly with NECxchange logo, motto, and zero banned jargon', () => {
    render(
      <MemoryRouter>
        <AppProvider>
          <WelcomeScreen />
        </AppProvider>
      </MemoryRouter>
    );
    expect(screen.getByText(/Pass academic gear across NEC/i)).toBeTruthy();
    expect(screen.getByText(/02/i)).toBeTruthy();
    expect(screen.getByText(/Request & Reserve/i)).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/FIFO|Prototype/i);
    expect(screen.getByTestId('landing-brand-logo').textContent).toBe('NECxchange');
    expect(screen.getByText(/By students, for students/i)).toBeTruthy();
  });

  it('hides Sample Account Quick-Switch on LoginScreen when demoData is false', async () => {
    vi.spyOn(services, 'getPublicConfig').mockResolvedValue({
      ok: true,
      data: { demoData: false, apiVersion: '2.0.0' },
      error: null,
    });

    render(
      <MemoryRouter>
        <AppProvider>
          <LoginScreen />
        </AppProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText(/Campus Portal Rules & Safety/i)).toBeTruthy();
    expect(screen.queryByText(/Sample Account Quick-Switch/i)).toBeNull();
    expect(document.body.textContent).not.toMatch(/Live NEC backend connected/i);
  });

  it('renders HubScreen with Title Case name, inline metadata, zero impact metrics, and Log out button', async () => {
    vi.spyOn(services, 'getSessionUser').mockResolvedValue({
      ok: true,
      data: {
        user: {
          id: 'usr_zero',
          fullName: 'KARTHIK   REDDY',
          regId: '22NEC0000501',
          gender: 'Male',
          year: '3rd',
          branch: 'CSE',
          block: 'A-Block',
          classNo: '304',
          section: 'A',
          hallTicketLocked: false,
        },
      },
      error: null,
    });
    vi.spyOn(services, 'getStats').mockResolvedValue({
      ok: true,
      data: {
        stats: { totalReused: 0, itemsSold: 0, itemsDonated: 0, estimatedMoneySaved: 0 },
      },
      error: null,
    });
    vi.spyOn(services, 'getMyHistory').mockResolvedValue({
      ok: true,
      data: { activeQueues: [], lockedMeetups: [], myListings: [], completedPurchases: [] },
      error: null,
    });
    vi.spyOn(services, 'getListings').mockResolvedValue({
      ok: true,
      data: { listings: [] },
      error: null,
    });

    render(
      <MemoryRouter>
        <AppProvider>
          <HubScreen />
        </AppProvider>
      </MemoryRouter>
    );

    expect(await screen.findByRole('heading', { name: 'Karthik Reddy' })).toBeTruthy();
    expect(screen.getAllByText(/\*\*\*\*0501/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Queue Slots: 0 \/ 2/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Log out/i })).toBeTruthy();
    expect(screen.getByText(/Campus Gear Advisor/i)).toBeTruthy();
    expect(screen.getByText(/Estimated Saved across NEC Nellore/i)).toBeTruthy();
  });

  it('renders AdminPinGate cleanly with autocomplete off and zero PIN hints', () => {
    render(
      <MemoryRouter>
        <AdminPinGate pinInput="" pinError="" onPinChange={vi.fn()} onUnlock={vi.fn()} />
      </MemoryRouter>
    );
    const pinInput = screen.getByLabelText(/Faculty Admin PIN/i);
    expect(pinInput.getAttribute('autocomplete')).toBe('off');
    expect(pinInput.getAttribute('placeholder')).toBe('Enter Faculty Admin PIN');
    expect(document.body.textContent).toMatch(/Authorized NEC Faculty/i);
    expect(document.body.textContent).not.toMatch(/Governance Console|Prototype|2026/i);
  });

  it('renders Sold and Donated completion footers in History tabs and excludes Sold in Browse', async () => {
    const soldRes = await services.getListings('usr_m_seller', { mode: 'all' });
    expect(soldRes.ok).toBe(true);
    expect(
      soldRes.data.listings.some((row) => row.status === 'Sold' || row.status === 'Donated')
    ).toBe(false);

    const mockListing = {
      id: 'lst_done_1',
      itemName: 'Casio fx-991EX',
      mode: 'Sell',
      status: 'Sold',
      price: 450,
      sellerName: 'KARTHIK REDDY',
      completedAt: '2026-12-08T10:00:00.000Z',
      inspection: { buyer: { matchesPhoto: true, working: true, noDamage: true } },
    };
    const donatedListing = { ...mockListing, id: 'lst_done_2', mode: 'Donate', status: 'Donated' };

    render(
      <MemoryRouter>
        <HistoryRequestsTab
          history={{
            lockedMeetups: [],
            activeQueues: [],
            completedPurchases: [
              {
                request: { id: 'req_1' },
                listing: mockListing,
                sellerReportInfo: { id: 'usr_m_seller' },
              },
            ],
          }}
          requestsCount={1}
          reportedKeys={new Set()}
          busyListingId=""
          onInspect={vi.fn()}
          onCancel={vi.fn()}
          onNeedHelp={vi.fn()}
          onReport={vi.fn()}
          onBrowse={vi.fn()}
        />
        <ListingsHistoryTab
          userYear="3rd"
          myListings={[donatedListing]}
          reportedKeys={new Set()}
          busyListingId=""
          onNeedHelp={vi.fn()}
          onReport={vi.fn()}
        />
      </MemoryRouter>
    );

    expect(screen.getByText('Sold · Handover Complete')).toBeTruthy();
    expect(screen.getByText('Donated · Handover Complete')).toBeTruthy();
  });
});
