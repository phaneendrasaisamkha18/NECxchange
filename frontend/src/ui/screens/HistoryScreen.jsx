/**
 * @file Student history, FIFO queue tracker, OTP handover records, and notification alerts screen.
 * @description Coordinates modular Requests, Listings, and Alerts tabs cleanly under ESLint caps.
 * @module @necxchange/frontend/ui/screens/HistoryScreen
 */

import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, ListOrdered, Package } from 'lucide-react';
import * as services from '../../services';
import { useApp } from '../../state/AppContext.jsx';
import { AppShell } from '../components/AppShell.jsx';
import { ErrorState, LoadingState } from '../components/EmptyState.jsx';
import { ReportModal } from '../components/ReportModal.jsx';
import { ToastBanner } from '../components/ToastBanner.jsx';
import { AlertsHistoryTab, ListingsHistoryTab } from './history/HistoryListingsAndAlerts.jsx';
import { HistoryRequestsTab } from './history/HistoryRequestsTab.jsx';

function useHistoryFetchState(user, setActiveTab) {
  const [history, setHistory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const applyResponse = useCallback(
    (res, pickTab) => {
      setLoading(false);
      if (!res.ok) {
        return setError(res.error);
      }
      setError('');
      setHistory(res.data);
      const reqTotal =
        res.data.lockedMeetups.length +
        res.data.activeQueues.length +
        res.data.completedPurchases.length;
      if (pickTab && reqTotal === 0 && res.data.myListings.length > 0) {
        setActiveTab('listings');
      }
      return undefined;
    },
    [setActiveTab]
  );

  const reloadNow = useCallback(
    (pickTab = false) => {
      if (!user) {
        return undefined;
      }
      let cancelled = false;
      services.getMyHistory(user.id).then((res) => !cancelled && applyResponse(res, pickTab));
      return () => {
        cancelled = true;
      };
    },
    [user, applyResponse]
  );

  useEffect(() => reloadNow(true), [reloadNow]);
  return { history, loading, error, reloadNow };
}

/**
 * Fetches student history buckets and auto-switches default tab when buyer queue is empty.
 * @param {object | null} user - Signed-in user object.
 * @returns {object} History data, active tab, loading/error state, and mutation handlers.
 */
function useHistoryController(user) {
  const { refreshNotifications } = useApp();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('requests');
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [busyListingId, setBusyListingId] = useState('');
  const { history, loading, error, reloadNow } = useHistoryFetchState(user, setActiveTab);

  const handleCancel = async (requestId, listingId) => {
    const res = await services.cancelRequest(user.id, { requestId, listingId });
    if (!res.ok) {
      return setFeedback({ type: 'error', message: res.error });
    }
    setFeedback({ type: 'success', message: 'Request cancelled and queue slot freed.' });
    reloadNow(false);
    return refreshNotifications(user.id);
  };

  return {
    history,
    activeTab,
    setActiveTab,
    loading,
    error,
    feedback,
    setFeedback,
    busyListingId,
    setBusyListingId,
    reloadNow,
    handleCancel,
    navigate,
  };
}

/**
 * Renders top History tab selector bar cleanly.
 * @param {object} props - Tab metadata, active tab id, and selection handler.
 * @returns {JSX.Element} Tab bar button group.
 */
function HistoryTabStrip(props) {
  const { tabs, activeTab, onSelect } = props;
  return (
    <div className="card-surface inline-flex flex-wrap items-center gap-1.5 p-2">
      {tabs.map((tab) => {
        const TabIcon = tab.icon;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onSelect(tab.id)}
            className={`inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-lg px-4 py-2 text-xs font-semibold tabular-nums transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal sm:min-h-[38px] ${
              activeTab === tab.id
                ? 'bg-navy text-white'
                : 'text-slate hover:bg-paper hover:text-ink'
            }`}
          >
            <TabIcon className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Renders History loading, error, or populated active tab content cleanly.
 * @param {object} props - Controller state, notifications list, user year, and action handlers.
 * @returns {JSX.Element} Active tab view container.
 */
function HistoryBodyContent(props) {
  const { ctrl, userYear, notifications, onInspect, onNeedHelp, onReport, onMarkRead } = props;
  if (ctrl.loading) {
    return <LoadingState message="Loading your campus history..." />;
  }
  if (ctrl.error) {
    return <ErrorState message={ctrl.error} onRetry={() => ctrl.reloadNow(false)} />;
  }
  const history = ctrl.history;
  const reportedKeys = new Set(
    (history.myReports || []).map((rep) => `${rep.listingId}:${rep.reportedUserId}`)
  );
  const reqTotal =
    history.lockedMeetups.length + history.activeQueues.length + history.completedPurchases.length;
  const tabs = [
    { id: 'requests', label: `My Requests (${reqTotal})`, icon: ListOrdered },
    { id: 'listings', label: `My Listings (${history.myListings.length})`, icon: Package },
    { id: 'alerts', label: `Alerts (${notifications.length})`, icon: Bell },
  ];

  return (
    <div className="space-y-5">
      <ToastBanner
        type={ctrl.feedback.type}
        message={ctrl.feedback.message}
        onDismiss={() => ctrl.setFeedback({ type: '', message: '' })}
      />
      <HistoryTabStrip tabs={tabs} activeTab={ctrl.activeTab} onSelect={ctrl.setActiveTab} />
      {ctrl.activeTab === 'requests' && (
        <HistoryRequestsTab
          history={history}
          requestsCount={reqTotal}
          reportedKeys={reportedKeys}
          busyListingId={ctrl.busyListingId}
          onInspect={onInspect}
          onCancel={ctrl.handleCancel}
          onNeedHelp={onNeedHelp}
          onReport={onReport}
          onBrowse={() => ctrl.navigate('/browse')}
        />
      )}
      {ctrl.activeTab === 'listings' && (
        <ListingsHistoryTab
          userYear={userYear}
          myListings={history.myListings}
          reportedKeys={reportedKeys}
          busyListingId={ctrl.busyListingId}
          onNeedHelp={onNeedHelp}
          onReport={onReport}
        />
      )}
      {ctrl.activeTab === 'alerts' && (
        <AlertsHistoryTab notifications={notifications} onMarkRead={onMarkRead} />
      )}
    </div>
  );
}

/**
 * Encapsulates inspection, need-help, and report submission callbacks for HistoryScreen.
 * @param {object} user - Signed-in student record.
 * @param {object} ctrl - Controller returned by useHistoryController.
 * @returns {object} Report modal state and action callbacks.
 */
function useHistoryActions(user, ctrl) {
  const [reportTarget, setReportTarget] = useState(null);
  const [reportBusy, setReportBusy] = useState(false);
  const [reportError, setReportError] = useState('');

  const handleInspect = async (listingId, checks) => {
    ctrl.setBusyListingId(listingId);
    const res = await services.submitInspection(user.id, { listingId, checks });
    ctrl.setBusyListingId('');
    if (!res.ok) {
      return ctrl.setFeedback({ type: 'error', message: res.error });
    }
    const msg = res.data.bothConfirmed
      ? 'Both inspections confirmed! Seller can verify the 4-digit OTP.'
      : 'Inspection checklist confirmed and timestamped.';
    ctrl.setFeedback({ type: 'success', message: msg });
    return ctrl.reloadNow(false);
  };

  const handleNeedHelp = async (listingId) => {
    ctrl.setBusyListingId(listingId);
    const res = await services.requestHelpOnLockedMeetup(user.id, { listingId });
    ctrl.setBusyListingId('');
    if (!res.ok) {
      return ctrl.setFeedback({ type: 'error', message: res.error });
    }
    return ctrl.navigate(`/admin/cases/${res.data.report.id}`);
  };

  const handleReportSubmit = async (payload) => {
    setReportBusy(true);
    setReportError('');
    const res = await services.submitReport(user.id, payload);
    setReportBusy(false);
    if (!res.ok) {
      return setReportError(res.error);
    }
    setReportTarget(null);
    ctrl.setFeedback({
      type: 'success',
      message: `Report submitted (${res.data.report.urgency} urgency).`,
    });
    return ctrl.reloadNow(false);
  };

  return {
    reportTarget,
    setReportTarget,
    reportBusy,
    reportError,
    setReportError,
    handleInspect,
    handleNeedHelp,
    handleReportSubmit,
  };
}

/**
 * History, FIFO Queue & OTP Handover Screen orchestrating student requests, listings, and alerts.
 * @returns {JSX.Element} Full student history page inside AppShell.
 */
export function HistoryScreen() {
  const { user, notifications, markNotificationRead } = useApp();
  const ctrl = useHistoryController(user);
  const acts = useHistoryActions(user, ctrl);
  const safeUser = user || {};

  return (
    <AppShell
      title="History, FIFO Queue & OTP Handover"
      subtitle={`Gender-scoped records for ${safeUser.fullName || ''} (${safeUser.gender || ''} Portal)`}
    >
      <HistoryBodyContent
        ctrl={ctrl}
        userYear={safeUser.year || ''}
        notifications={notifications}
        onInspect={acts.handleInspect}
        onNeedHelp={acts.handleNeedHelp}
        onReport={acts.setReportTarget}
        onMarkRead={markNotificationRead}
      />
      <ReportModal
        open={Boolean(acts.reportTarget)}
        targetUser={acts.reportTarget?.user}
        listing={acts.reportTarget?.listing}
        loading={acts.reportBusy}
        error={acts.reportError}
        onSubmit={acts.handleReportSubmit}
        onClose={() => {
          acts.setReportTarget(null);
          acts.setReportError('');
        }}
      />
    </AppShell>
  );
}
