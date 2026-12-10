/**
 * @file Signed-in student home dashboard displaying portal identity, active queue count, and impact metrics.
 * @description Coordinates parallel fetch of impact stats, history counters, and portal stock counts cleanly.
 * @module @necxchange/frontend/ui/screens/HubScreen
 */

import { useCallback, useEffect, useState } from 'react';
import { LogOut, ShieldCheck } from 'lucide-react';
import { FIRST_YR_MAX_ACTIVE } from '../../lib/constants.js';
import { maskIdentityCode } from '../../lib/format.js';
import * as services from '../../services';
import { useApp } from '../../state/AppContext.jsx';
import { AppShell } from '../components/AppShell.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/EmptyState.jsx';
import {
  HubActivityLinks,
  HubImpactSection,
  HubQuickActionsGrid,
} from './hub/HubActionsAndImpact.jsx';

function resolveHubSessionBadge(serviceStatus) {
  if (serviceStatus && serviceStatus.hasBackend && !serviceStatus.isOfflineFallback) {
    return 'Verified NEC student session';
  }
  return 'Demo mode (this device only)';
}

/**
 * Renders the navy student profile header card with active queue slots and Hall Ticket indicator.
 * @param {object} props - Authenticated student object and active queue count.
 * @returns {JSX.Element} Hero student portal summary box.
 */
function HubHeroBanner(props) {
  const safeUser = props.user || {};
  const lockStatus = safeUser.hallTicketLocked ? 'Hall Ticket Locked' : 'Reg ID Verified';
  const sessionBadge = resolveHubSessionBadge(props.serviceStatus);
  const maskedId = maskIdentityCode(safeUser.regId);

  return (
    <section className="flex flex-col justify-between gap-4 rounded-lg border border-navy-hover bg-navy p-5 text-white shadow-card sm:flex-row sm:items-center sm:p-6">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded border border-white/25 bg-navy-hover px-2 py-0.5 font-mono text-xs font-medium uppercase tracking-wider text-vellum">
            {safeUser.gender} Portal
          </span>
          <span className="inline-flex items-center gap-1 rounded border border-white/25 bg-navy-hover px-2 py-0.5 font-mono text-xs text-vellum">
            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
            {sessionBadge}
          </span>
          <span className="font-mono text-xs tabular-nums text-vellum">
            {maskedId} · {safeUser.year} Year, {safeUser.branch}
          </span>
        </div>
        <h1 className="font-serif text-2xl font-semibold text-white sm:text-3xl">
          Welcome, {safeUser.fullName || 'Student'}
        </h1>
        <p className="text-sm tabular-nums text-vellum">
          {safeUser.block} · Class {safeUser.classNo} · Section {safeUser.section}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="rounded-lg border border-white/25 bg-navy-hover px-3.5 py-2 text-xs tabular-nums">
          <div className="font-mono text-xs uppercase tracking-wider text-vellum">Queue Slots</div>
          <div className="mt-0.5 font-mono text-sm font-medium text-white">
            {props.activeQueuesCount} / {FIRST_YR_MAX_ACTIVE} USED
          </div>
        </div>
        <div className="rounded-lg border border-white/25 bg-navy-hover px-3.5 py-2 text-xs">
          <div className="font-mono text-xs uppercase tracking-wider text-vellum">Verification</div>
          <div className="mt-0.5 font-mono text-sm font-medium text-white">{lockStatus}</div>
        </div>
        {props.onLogout && (
          <button
            type="button"
            onClick={props.onLogout}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-white/30 bg-navy-hover px-3 py-2 text-xs font-semibold text-white hover:border-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Log out</span>
          </button>
        )}
      </div>
    </section>
  );
}

/**
 * Returns the first error message across concurrent hub requests, if any.
 *
 * @param {Array<{ ok: boolean, error?: string }>} responses - API response objects.
 * @returns {string} Error message or empty string when all succeeded.
 */
function extractHubError(responses) {
  const failed = responses.find((res) => !res.ok);
  return failed ? failed.error || 'Failed loading hub.' : '';
}

/**
 * Fetches dashboard stats, listing totals, and active queue counters on mount without synchronous effect state.
 * @param {string | undefined} userId - Authenticated student id.
 * @returns {object} Dashboard state, errors, and reload callback.
 */
function useHubData(userId) {
  const [stats, setStats] = useState(null);
  const [counts, setCounts] = useState({ total: 0, donate: 0 });
  const [summary, setSummary] = useState({ queues: 0, listings: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchAll = useCallback(() => {
    if (!userId) {
      return undefined;
    }
    let cancelled = false;
    Promise.all([
      services.getStats(),
      services.getMyHistory(userId),
      services.getListings(userId, { mode: 'all', branch: 'all', category: 'all' }),
    ]).then(([statsRes, historyRes, listRes]) => {
      if (cancelled) {
        return;
      }
      setLoading(false);
      const failure = extractHubError([statsRes, historyRes, listRes]);
      if (failure) {
        setError(failure);
        return;
      }
      setError('');
      setStats(statsRes.data.stats || statsRes.data);
      setSummary({
        queues: historyRes.data.activeQueues.length + historyRes.data.lockedMeetups.length,
        listings: historyRes.data.myListings.length,
      });
      const list = listRes.data.listings;
      setCounts({
        total: list.length,
        donate: list.filter((row) => row.mode === 'Donate').length,
      });
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => fetchAll(), [fetchAll]);
  return {
    stats,
    counts,
    summary,
    loading,
    error,
    retry: () => {
      setLoading(true);
      fetchAll();
    },
  };
}

/**
 * Renders Hub content view cleanly using early returns.
 * @param {object} props - Loaded hub state, student profile, and alert counter.
 * @returns {JSX.Element} Loading, error, or interactive hub body.
 */
function HubBodyContent(props) {
  const { hub, user, notificationCount, serviceStatus, onLogout } = props;
  if (hub.loading) {
    return <LoadingState />;
  }
  if (hub.error) {
    return <ErrorState message={hub.error} onRetry={hub.retry} />;
  }
  return (
    <div className="space-y-6">
      <HubHeroBanner
        user={user}
        activeQueuesCount={hub.summary.queues}
        serviceStatus={serviceStatus}
        onLogout={onLogout}
      />
      <HubQuickActionsGrid user={user} counts={hub.counts} />
      <HubActivityLinks
        activeQueuesCount={hub.summary.queues}
        myListingsCount={hub.summary.listings}
        unreadCount={notificationCount}
      />
      {hub.stats ? (
        <HubImpactSection stats={hub.stats} />
      ) : (
        <EmptyState title="No campus stats yet" />
      )}
    </div>
  );
}

/**
 * Home Hub Dashboard summarizing portal status, navigation shortcuts, and campus impact.
 * @returns {JSX.Element} Full student dashboard page.
 */
export function HubScreen() {
  const { user, notificationCount, serviceStatus, logout } = useApp();
  const hub = useHubData(user?.id);

  useEffect(() => {
    services.triggerSilentBackendWakeup();
  }, []);

  return (
    <AppShell>
      <HubBodyContent
        hub={hub}
        user={user}
        notificationCount={notificationCount}
        serviceStatus={serviceStatus}
        onLogout={logout}
      />
    </AppShell>
  );
}
