import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import rootVercel from '../../../vercel.json' with { type: 'json' };
import frontendVercel from '../../vercel.json' with { type: 'json' };
import { API_TIMEOUT_MS } from '../../src/lib/constants';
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

  it('uses 65s timeout, suppresses waking banner on silent /health fail, auto-clears waking state on recovery, and rotates Idempotency-Key per submission', async () => {
    expect(API_TIMEOUT_MS).toBe(65000);
    vi.stubEnv('VITE_API_BASE_URL', 'https://necxchange-api.onrender.com');
    vi.resetModules();

    const sentIdemKeys = [];
    const scriptedResponses = [
      () => Promise.reject(new Error('silent wake-up timeout')),
      () => Promise.resolve({ ok: false, status: 503, json: async () => ({}) }),
      () =>
        Promise.resolve({
          ok: true,
          status: 201,
          json: async () => ({ ok: true, data: { listing: { id: 'lst_1' } }, error: null }),
        }),
      () => Promise.reject(new Error('network down 1')),
      () => Promise.reject(new Error('network down 2')),
      () => Promise.reject(new Error('network down 3')),
      () =>
        Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ ok: true, data: { items: [] }, error: null }),
        }),
    ];
    const fetchMock = vi.fn().mockImplementation(async (_url, init) => {
      const idemHeader = init?.headers?.['Idempotency-Key'];
      if (idemHeader) {
        sentIdemKeys.push(idemHeader);
      }
      return scriptedResponses.shift()();
    });
    vi.stubGlobal('fetch', fetchMock);

    const httpClient = await import('../../src/services/api/httpClient');
    httpClient.triggerSilentBackendWakeup();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(httpClient.getServiceStatus().isOfflineFallback).toBe(false);

    const fixedKey = '11111111-1111-4111-8111-111111111111';
    const postRes = await httpClient.apiRequest('/listings', {
      method: 'POST',
      headers: { 'Idempotency-Key': fixedKey },
      body: { itemName: 'Casio Calculator' },
    });
    expect(postRes.ok).toBe(true);
    expect(sentIdemKeys).toEqual([fixedKey, fixedKey]);

    const secondPost = await httpClient.apiRequest('/listings', {
      method: 'POST',
      headers: { 'Idempotency-Key': fixedKey },
      body: { itemName: 'Omega Drafter' },
    });
    expect(secondPost.ok).toBe(false);
    expect(sentIdemKeys[2]).not.toBe(fixedKey);
    expect(httpClient.getServiceStatus().isOfflineFallback).toBe(true);

    const recoveryRes = await httpClient.apiRequest('/listings');
    expect(recoveryRes.ok).toBe(true);
    expect(httpClient.getServiceStatus().isOfflineFallback).toBe(false);
  });

  it('keeps GET retrying through cold-start 502s beyond 3 failures and recovers cleanly on Retry', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://necxchange-api.onrender.com');
    vi.resetModules();

    let getCount = 0;
    let allowHealthOk = false;
    let healthCalls = 0;
    const fetchMock = vi.fn().mockImplementation(async (url, init) => {
      if (String(url).endsWith('/health')) {
        healthCalls += 1;
        return allowHealthOk && healthCalls >= 2
          ? { ok: true, status: 200, json: async () => ({ ok: true }) }
          : { ok: false, status: 502, json: async () => ({}) };
      }
      if (init?.method === 'POST') {
        return { ok: false, status: 502, json: async () => ({}) };
      }
      getCount += 1;
      if (getCount <= 5) {
        return { ok: false, status: 502, json: async () => ({}) };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ ok: true, data: { listings: [] }, error: null }),
      };
    });
    vi.stubGlobal('fetch', fetchMock);
    vi.useFakeTimers();

    const httpClient = await import('../../src/services/api/httpClient');
    const getPromise = httpClient.apiRequest('/listings');
    await vi.advanceTimersByTimeAsync(15000);
    const res = await getPromise;

    expect(res.ok).toBe(true);
    expect(getCount).toBe(6);
    expect(httpClient.getServiceStatus().isOfflineFallback).toBe(false);

    const failPostPromise = httpClient.apiRequest('/listings', {
      method: 'POST',
      body: { itemName: 'Draft' },
    });
    await vi.advanceTimersByTimeAsync(2500);
    const failPost = await failPostPromise;
    expect(failPost.ok).toBe(false);
    expect(httpClient.getServiceStatus().isOfflineFallback).toBe(true);

    healthCalls = 0;
    allowHealthOk = true;
    const probePromise = httpClient.probeApiHealthNow();
    await vi.advanceTimersByTimeAsync(5000);
    expect(await probePromise).toBe(true);
    expect(httpClient.getServiceStatus().connectionState).toBe('online');
  });

  it('S1: fetches protected /api/listings/:id/image with Authorization header as a blob URL in AuthenticatedImage', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://necxchange-api.onrender.com');
    vi.resetModules();
    const { writeApiToken } = await import('../../src/services/storage');
    writeApiToken('jwt-student-abc');

    const createObjUrlSpy = vi
      .fn()
      .mockReturnValue('blob:https://necxchange.vercel.app/mock-img-1');
    const revokeObjUrlSpy = vi.fn();
    vi.stubGlobal('URL', { createObjectURL: createObjUrlSpy, revokeObjectURL: revokeObjUrlSpy });

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      blob: async () => new Blob(['png-bytes'], { type: 'image/png' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const { AuthenticatedImage } = await import('../../src/ui/components/AuthenticatedImage');
    const { unmount } = render(
      <AuthenticatedImage src="/api/listings/lst_m_1/image" alt="Mini Drafter" />
    );

    await waitFor(() => {
      const img = screen.getByRole('img', { name: 'Mini Drafter' });
      expect(img.tagName).toBe('IMG');
      expect(img.getAttribute('src')).toBe('blob:https://necxchange.vercel.app/mock-img-1');
    });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://necxchange-api.onrender.com/api/listings/lst_m_1/image',
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer jwt-student-abc' }),
      })
    );
    unmount();
    expect(revokeObjUrlSpy).toHaveBeenCalledWith('blob:https://necxchange.vercel.app/mock-img-1');
    writeApiToken(null);
  });

  it('Q1: coalesces concurrent GETs and retries 503 idempotent POST with exponential backoff under fake timers', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://necxchange-api.onrender.com');
    vi.resetModules();

    let calls = 0;
    const fetchMock = vi.fn().mockImplementation(async (_url, init) => {
      calls += 1;
      if (init?.method === 'POST' && calls < 3) {
        return { ok: false, status: 503, json: async () => ({}) };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ ok: true, data: { items: ['a'], created: true }, error: null }),
      };
    });
    vi.stubGlobal('fetch', fetchMock);
    vi.useFakeTimers();

    const httpClient = await import('../../src/services/api/httpClient');
    const [r1, r2] = await Promise.all([
      httpClient.apiRequest('/listings'),
      httpClient.apiRequest('/listings'),
    ]);
    expect(r1.ok).toBe(true);
    expect(r2.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    calls = 0;
    const postPromise = httpClient.apiRequest('/listings', {
      method: 'POST',
      headers: { 'Idempotency-Key': '22222222-2222-4222-8222-222222222222' },
      body: { itemName: 'Lab Coat' },
    });
    await vi.advanceTimersByTimeAsync(5000);
    const postOut = await postPromise;
    expect(postOut.ok).toBe(true);
    expect(calls).toBe(3);

    const { StatCard } = await import('../../src/ui/components/StatCard');
    render(<StatCard label="Items Reused" value="14" />);
    expect(screen.getByText('Items Reused')).toBeTruthy();
  });
});
