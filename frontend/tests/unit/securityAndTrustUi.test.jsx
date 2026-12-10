import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import rootVercel from '../../../vercel.json' with { type: 'json' };
import frontendVercel from '../../vercel.json' with { type: 'json' };
import { clearFormDraft, readFormDraft, writeFormDraft } from '../../src/lib/drafts';
import { usePolitePolling } from '../../src/lib/usePolitePolling';
import { OfflineBanner } from '../../src/ui/components/OfflineBanner';
import { PortalTrustStrip } from '../../src/ui/components/PortalTrustStrip';
import { ReportModal } from '../../src/ui/components/ReportModal';
import { AppProvider } from '../../src/state/AppContext';

vi.mock('../../src/state/AppContext', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    useApp: () => ({
      serviceStatus: { hasBackend: true, isOfflineFallback: true, connectionState: 'waking' },
    }),
  };
});

describe('Phase 5 CSP, Phase 6 Trust Cues & Cold-Start Resilience UI', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    cleanup();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.useRealTimers();
    vi.resetModules();
  });

  it('keeps identical hardened CSP and security headers across root and frontend vercel.json', () => {
    expect(rootVercel.headers).toEqual(frontendVercel.headers);
    const headerRules = rootVercel.headers[0].headers;
    const csp = headerRules.find((item) => item.key === 'Content-Security-Policy')?.value || '';
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("style-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain('unsafe-inline');
    expect(csp).not.toContain('unsafe-eval');
  });

  it('renders honest session indicators, masked Reg IDs, waking banner retry, and confidential zero-ragging report notice', async () => {
    render(
      <MemoryRouter>
        <AppProvider>
          <OfflineBanner />
          <PortalTrustStrip
            user={{
              gender: 'Male',
              branch: 'CSE',
              year: '3rd',
              regId: '22NEC0000501',
            }}
            serviceStatus={{ hasBackend: false, isOfflineFallback: false }}
          />
          <PortalTrustStrip
            user={{
              gender: 'Female',
              branch: 'AI',
              year: '1st',
              regId: '24NEC0004302',
            }}
            serviceStatus={{ hasBackend: true, isOfflineFallback: false }}
          />
          <ReportModal
            open
            targetUser={{ id: 'usr_target', regId: '22NEC0000501' }}
            listing={{ id: 'lst_draft_1', itemName: 'Omega Drafter' }}
            loading={false}
            error=""
            onSubmit={vi.fn()}
            onClose={vi.fn()}
          />
        </AppProvider>
      </MemoryRouter>
    );

    expect(screen.getByText(/Connecting to NEC campus server/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Retry/i })).toBeTruthy();
    expect(screen.getByText(/Demo mode \(this device only\)/i)).toBeTruthy();
    expect(screen.getByText(/Verified NEC student session/i)).toBeTruthy();
    expect(screen.getAllByText(/\*\*\*\*0501/).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/\*\*\*\*4302/)).toBeTruthy();
    expect(screen.getByText(/Confidential Zero-Ragging Guarantee/i)).toBeTruthy();

    const textArea = screen.getByLabelText(/Incident Details/i);
    fireEvent.change(textArea, { target: { value: 'Draft saved during cold start test.' } });
    await waitFor(() => {
      const saved = window.sessionStorage.getItem('nec_draft_v1:report:lst_draft_1');
      expect(saved).toContain('Draft saved during cold start test.');
    });

    writeFormDraft('sell', { itemName: 'Temp Drafter' });
    expect(readFormDraft('sell')).toEqual({ itemName: 'Temp Drafter' });
    clearFormDraft('sell');
    expect(readFormDraft('sell')).toBeNull();
  });

  it('coerces API mode status, deduplicates GETs, probes /api/health once, and executes polite visibility polling', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://necxchange-api.onrender.com/');
    vi.resetModules();

    const fetchMock = vi.fn().mockImplementation(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ ok: true, serverNow: '2026-12-10T01:00:00.000Z', data: { items: [] } }),
    }));
    vi.stubGlobal('fetch', fetchMock);

    const httpClient = await import('../../src/services/api/httpClient');
    expect(httpClient.getServiceStatus().hasBackend).toBe(true);

    httpClient.triggerSilentBackendWakeup();
    httpClient.triggerSilentBackendWakeup();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    const [firstGet, secondGet] = await Promise.all([
      httpClient.apiRequest('/listings'),
      httpClient.apiRequest('/listings'),
    ]);
    expect(firstGet.ok).toBe(true);
    expect(secondGet.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(await httpClient.probeApiHealthNow()).toBe(true);

    const pollFn = vi.fn().mockResolvedValue({ ok: true });
    function PollHarness() {
      usePolitePolling(pollFn, true);
      return <span>polling</span>;
    }
    vi.useFakeTimers();
    const { unmount } = render(<PollHarness />);
    await vi.advanceTimersByTimeAsync(15000);
    expect(pollFn).toHaveBeenCalledTimes(1);
    unmount();
  });
});
