/**
 * @file Signed-in student home dashboard displaying clean portal header, navigation shortcuts, and live campus impact.
 * @description Coordinates parallel fetch of impact stats, history counters, and portal stock counts cleanly.
 * @module @necxchange/frontend/ui/screens/HubScreen
 */

import { useCallback, useEffect, useState } from 'react';
import { LogOut } from 'lucide-react';
import { FIRST_YR_MAX_ACTIVE } from '../../lib/constants.js';
import { formatPersonName, maskIdentityCode } from '../../lib/format.js';
import { useAutoRetryOnOnline } from '../../lib/useAutoRetryOnOnline.js';
import * as services from '../../services';
import { useApp } from '../../state/AppContext.jsx';
import { AppShell } from '../components/AppShell.jsx';
import { Badge } from '../components/Badge.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/EmptyState.jsx';
import { IdText } from '../components/IdText.jsx';
import { PageHeader } from '../components/PageHeader.jsx';
import {
  HubActivityLinks,
  HubImpactSection,
  HubQuickActionsGrid,
} from './hub/HubActionsAndImpact.jsx';

function resolveSessionTag(serviceStatus) {
  if (serviceStatus && serviceStatus.hasBackend && !serviceStatus.isOfflineFallback) {
    return 'Verified NEC student session';
  }
  return 'Demo mode (this device only)';
}

function HubHeaderSubtitle({ user }) {
  const maskedId = maskIdentityCode(user.regId);
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm tabular-nums text-ink-soft">
      <span>{user.year} Year</span>
      <span aria-hidden="true">·</span>
      <span>{user.branch}</span>
      <span aria-hidden="true">·</span>
      <span>{user.block}</span>
      <span aria-hidden="true">·</span>
      <span>Class {user.classNo}</span>
      <span aria-hidden="true">·</span>
      <span>Section {user.section}</span>
      <span aria-hidden="true">·</span>
      <IdText>{maskedId}</IdText>
      <span aria-hidden="true">·</span>
      <span>{user.gender} Portal</span>
    </span>
  );
}

function HubHeaderPills({ user, activeQueuesCount, serviceStatus, onLogout }) {
  const lockStatus = user.hallTicketLocked ? 'Hall Ticket Locked' : 'Verified';
  const sessionTag = resolveSessionTag(serviceStatus);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Badge tone="neutral">
        Queue Slots: {activeQueuesCount} / {FIRST_YR_MAX_ACTIVE}
      </Badge>
      <Badge tone="emerald">{lockStatus}</Badge>
      <Badge tone="neutral">{sessionTag}</Badge>
      {onLogout && (
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-ink hover:border-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-text"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Log out</span>
        </button>
      )}
    </div>
  );
}

function extractHubError(responses) {
  const failed = responses.find((res) => !res.ok);
  return failed ? failed.error || 'Failed loading hub.' : '';
}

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
  const retry = useCallback(() => {
    setLoading(true);
    setError('');
    fetchAll();
  }, [fetchAll]);
  return { stats, counts, summary, loading, error, retry };
}

function HubBodyContent(props) {
  const { hub, user, notificationCount, serviceStatus, onLogout } = props;
  if (hub.loading) {
    return <LoadingState />;
  }
  if (hub.error) {
    return <ErrorState message={hub.error} onRetry={hub.retry} />;
  }
  const safeUser = user || {};

  return (
    <div className="space-y-6">
      <PageHeader
        title={formatPersonName(safeUser.fullName) || 'Student Hub'}
        subtitle={<HubHeaderSubtitle user={safeUser} />}
        actions={
          <HubHeaderPills
            user={safeUser}
            activeQueuesCount={hub.summary.queues}
            serviceStatus={serviceStatus}
            onLogout={onLogout}
          />
        }
      />
      <HubQuickActionsGrid user={safeUser} counts={hub.counts} />
      <HubActivityLinks
        counts={hub.counts}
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
 *
 * @returns {JSX.Element} Full student dashboard page.
 */
export function HubScreen() {
  const { user, notificationCount, serviceStatus, logout } = useApp();
  const hub = useHubData(user?.id);
  useAutoRetryOnOnline({
    error: hub.error,
    connectionState: serviceStatus?.connectionState,
    onRetry: hub.retry,
  });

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
