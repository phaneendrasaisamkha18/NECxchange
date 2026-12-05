import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  ShieldAlert,
  ArrowRight,
  History as HistoryIcon,
  Layers,
  Clock,
  ListOrdered,
  Package,
  CheckCircle2,
} from 'lucide-react';
import * as services from '../../services';
import { useApp } from '../../state/AppContext';
import { formatCurrency, formatDateTime } from '../../lib/format';
import { AppShell } from '../components/AppShell';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { EmptyState, ErrorState, LoadingState } from '../components/EmptyState';
import { OtpBanner } from '../components/OtpBanner';
import { ReportModal } from '../components/ReportModal';
import { ToastBanner } from '../components/ToastBanner';

export function HistoryScreen() {
  const { user, notifications, markNotificationRead, refreshNotifications } = useApp();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [history, setHistory] = useState(null);
  const [activeTab, setActiveTab] = useState('all');
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const [reportTarget, setReportTarget] = useState(null);
  const [reportBusy, setReportBusy] = useState(false);
  const [reportError, setReportError] = useState('');

  const loadHistory = async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    const res = await services.getMyHistory(user.id);
    setLoading(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setHistory(res.data);
  };

  useEffect(() => {
    loadHistory();
  }, [user?.id]);

  const handleCancel = async (requestId) => {
    const res = await services.cancelRequest(user.id, { requestId });
    if (!res.ok) {
      setFeedback({ type: 'error', message: res.error });
      return;
    }
    setFeedback({ type: 'success', message: 'Request cancelled.' });
    await Promise.all([loadHistory(), refreshNotifications(user.id)]);
  };

  const handleSubmitReport = async (payload) => {
    setReportBusy(true);
    setReportError('');
    const res = await services.submitReport(user.id, payload);
    setReportBusy(false);
    if (!res.ok) {
      setReportError(res.error);
      return;
    }
    setReportTarget(null);
    setFeedback({
      type: 'success',
      message: `Safety report submitted (${res.data.report.urgency} urgency) to NEC Anti-Ragging Admin.`,
    });
    await loadHistory();
  };

  const alreadyReportedListingIds = new Set(
    (history?.myReports || []).map((r) => `${r.listingId}:${r.reportedUserId}`)
  );

  const tabs = history
    ? [
        { id: 'all', label: 'All Activity', icon: Layers },
        { id: 'locked', label: `Meet-ups (${history.lockedMeetups.length})`, icon: Clock },
        { id: 'queues', label: `Queues (${history.activeQueues.length})`, icon: ListOrdered },
        { id: 'listings', label: `Listings (${history.myListings.length})`, icon: Package },
        { id: 'completed', label: `Completed (${history.completedPurchases.length})`, icon: CheckCircle2 },
        { id: 'alerts', label: `Alerts (${notifications.length})`, icon: Bell },
      ]
    : [];

  const showSection = (id) => activeTab === 'all' || activeTab === id;

  return (
    <AppShell
      title="History, Queues & Meet-ups"
      subtitle={`Gender-scoped activity for ${user?.fullName} (${user?.gender} Portal)`}
    >
      {loading ? (
        <LoadingState message="Loading your campus history..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadHistory} />
      ) : (
        <div className="space-y-5">
          {feedback.message && (
            <ToastBanner
              type={feedback.type}
              message={feedback.message}
              onDismiss={() => setFeedback({ type: '', message: '' })}
            />
          )}

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {tabs.map((tab) => {
              const TabIcon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border transition-colors duration-150 tabular-nums ${
                    activeTab === tab.id
                      ? 'bg-[#0F766E] text-white border-[#0F766E]'
                      : 'bg-white text-[#475569] border-[#D7E1EC] hover:border-[#0F766E] hover:text-[#0F766E]'
                  }`}
                >
                  <TabIcon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {showSection('locked') &&
            (history.lockedMeetups.length > 0 ? (
              <section className="space-y-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#B45309]">
                  Locked Meet-ups (Ready for Handover)
                </h2>
                <div className="space-y-3">
                  {history.lockedMeetups.map(({ request, listing, sellerReportInfo }) => {
                    const reported = alreadyReportedListingIds.has(
                      `${listing.id}:${sellerReportInfo.id}`
                    );
                    return (
                      <div
                        key={request.id}
                        className="card-surface border-l-4 border-l-[#D97706] p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <Link
                              to={`/item/${listing.id}`}
                              className="text-sm font-bold text-[#0F766E] hover:underline"
                            >
                              {listing.itemName}
                            </Link>
                            <p className="text-xs text-[#475569] mt-0.5 tabular-nums">
                              Seller: {listing.sellerName} ({listing.sellerPhone}) · Spot:{' '}
                              <strong>{listing.meetUpSpot}</strong> ({listing.meetUpTime})
                            </p>
                          </div>
                          <Badge status="Fixed/Locked" />
                        </div>

                        {listing.otpCode && <OtpBanner listing={listing} />}

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0]">
                          <div className="flex items-center gap-2">
                            <Link
                              to={`/item/${listing.id}`}
                              className="text-xs font-semibold text-[#0F766E] hover:underline"
                            >
                              Open Listing
                            </Link>
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => handleCancel(request.id)}
                            >
                              Cancel Request
                            </Button>
                          </div>
                          {!reported && (
                            <Button
                              variant="danger-plain"
                              size="sm"
                              onClick={() =>
                                setReportTarget({ user: sellerReportInfo, listing })
                              }
                            >
                              <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                              Report Seller
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ) : (
              activeTab === 'locked' && (
                <EmptyState
                  title="No locked meet-ups right now"
                  description="When a senior accepts your #1 request, the meet-up spot and OTP appear here."
                />
              )
            ))}

          {showSection('queues') && (
            <section className="space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#0369A1]">
                Active Queue Requests ({history.activeQueues.length})
              </h2>
              {history.activeQueues.length === 0 ? (
                <EmptyState
                  icon={HistoryIcon}
                  title="No pending queue requests"
                  description="When you request gear from seniors, your FIFO position appears here."
                />
              ) : (
                <div className="space-y-2.5">
                  {history.activeQueues.map(({ request, listing, sellerReportInfo }) => {
                    const reported = alreadyReportedListingIds.has(
                      `${listing.id}:${sellerReportInfo.id}`
                    );
                    return (
                      <div
                        key={request.id}
                        className="card-surface border-l-4 border-l-[#0284C7] p-4 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <Link
                            to={`/item/${listing.id}`}
                            className="text-sm font-bold text-[#0F766E] hover:underline"
                          >
                            {listing.itemName}
                          </Link>
                          <div className="text-xs text-[#475569] mt-0.5 tabular-nums">
                            Position <strong>#{request.position}</strong> ·{' '}
                            {listing.mode === 'Donate' ? 'Free' : formatCurrency(listing.price)} ·{' '}
                            Seller: {listing.sellerName} ({listing.sellerYear} Yr{' '}
                            {listing.sellerBranch})
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge status={request.status} />
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => handleCancel(request.id)}
                          >
                            Cancel
                          </Button>
                          {!reported && (
                            <Button
                              variant="danger-plain"
                              size="sm"
                              onClick={() =>
                                setReportTarget({ user: sellerReportInfo, listing })
                              }
                            >
                              Report
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {showSection('listings') && (
            <section className="space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#0F766E]">
                My Listings ({history.myListings.length})
              </h2>
              {history.myListings.length === 0 ? (
                <EmptyState
                  title="No listings posted yet"
                  description={
                    user?.year === '1st'
                      ? '2nd-4th year seniors can post items to sell or donate.'
                      : 'Post used academic gear to sell or donate to juniors.'
                  }
                />
              ) : (
                <div className="space-y-2.5">
                  {history.myListings.map((listing) => {
                    const targetBuyer = listing.lockedBuyer || listing.completedBuyer;
                    const reported =
                      targetBuyer &&
                      alreadyReportedListingIds.has(`${listing.id}:${targetBuyer.id}`);

                    return (
                      <div
                        key={listing.id}
                        className="card-surface border-l-4 border-l-[#0F766E] p-4 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <Link
                            to={`/item/${listing.id}`}
                            className="text-sm font-bold text-[#0F766E] hover:underline"
                          >
                            {listing.itemName}
                          </Link>
                          <div className="text-xs text-[#475569] mt-0.5 tabular-nums">
                            {listing.mode === 'Donate'
                              ? 'Free (Donation)'
                              : formatCurrency(listing.price)}{' '}
                            · Queue: {listing.queueCount} active
                            {listing.lockedBuyer
                              ? ` · Locked to ${listing.lockedBuyer.name}`
                              : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge status={listing.status} />
                          {targetBuyer && !reported && (
                            <Button
                              variant="danger-plain"
                              size="sm"
                              onClick={() => setReportTarget({ user: targetBuyer, listing })}
                            >
                              Report Buyer
                            </Button>
                          )}
                          <Link
                            to={`/item/${listing.id}`}
                            className="inline-flex items-center gap-1 text-xs font-bold text-[#0F766E] hover:underline"
                          >
                            Manage
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {showSection('completed') && (
            <section className="space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#047857]">
                Completed Purchases &amp; Donations ({history.completedPurchases.length})
              </h2>
              {history.completedPurchases.length === 0 ? (
                <EmptyState title="No completed purchases yet" />
              ) : (
                <div className="space-y-2.5">
                  {history.completedPurchases.map(({ request, listing, sellerReportInfo }) => {
                    const reported = alreadyReportedListingIds.has(
                      `${listing.id}:${sellerReportInfo.id}`
                    );
                    return (
                      <div
                        key={request.id}
                        className="card-surface border-l-4 border-l-[#059669] p-4 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <Link
                            to={`/item/${listing.id}`}
                            className="text-sm font-bold text-[#0F766E] hover:underline"
                          >
                            {listing.itemName}
                          </Link>
                          <div className="text-xs text-[#475569] mt-0.5 tabular-nums">
                            From {listing.sellerName} ·{' '}
                            {listing.mode === 'Donate' ? 'Free' : formatCurrency(listing.price)} ·{' '}
                            {formatDateTime(listing.completedAt)}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge status={listing.status} />
                          {!reported && (
                            <Button
                              variant="danger-plain"
                              size="sm"
                              onClick={() =>
                                setReportTarget({ user: sellerReportInfo, listing })
                              }
                            >
                              Report
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {showSection('alerts') && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                  Notifications ({notifications.length})
                </h2>
              </div>
              {notifications.length === 0 ? (
                <EmptyState title="No notifications yet" />
              ) : (
                <div className="space-y-2">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`card-surface p-3.5 flex items-start justify-between gap-3 ${
                        !n.read ? 'border-l-4 border-l-[#0F766E] bg-[#F0FDFA]' : ''
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="text-xs font-bold text-[#0F172A]">{n.title}</div>
                        <p className="text-xs text-[#475569]">{n.message}</p>
                        <div className="text-[11px] text-[#64748B] tabular-nums">
                          {formatDateTime(n.createdAt)}
                        </div>
                      </div>
                      {!n.read && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => markNotificationRead(n.id)}
                        >
                          Mark read
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      <ReportModal
        open={Boolean(reportTarget)}
        targetUser={reportTarget?.user}
        listing={reportTarget?.listing}
        loading={reportBusy}
        error={reportError}
        onSubmit={handleSubmitReport}
        onClose={() => {
          setReportTarget(null);
          setReportError('');
        }}
      />
    </AppShell>
  );
}
