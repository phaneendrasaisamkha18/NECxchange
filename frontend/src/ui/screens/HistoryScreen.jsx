import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  ShieldAlert,
  ArrowRight,
  History as HistoryIcon,
  ListOrdered,
  Package,
  CheckCircle2,
  KeyRound,
  AlertTriangle,
  MapPin,
  LifeBuoy,
} from 'lucide-react';
import * as services from '../../services';
import { useApp } from '../../state/AppContext';
import {
  formatCountdown,
  formatCurrency,
  formatDateTime,
  getCategoryLabel,
} from '../../lib/format';
import { AppShell } from '../components/AppShell';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { EmptyState, ErrorState, LoadingState } from '../components/EmptyState';
import { InspectionChecklistBox } from '../components/InspectionChecklistBox';
import { OtpBanner } from '../components/OtpBanner';
import { ReportModal } from '../components/ReportModal';
import { ToastBanner } from '../components/ToastBanner';

function FifoTracker({ currentRank = 1, totalInQueue = 1, isLocked = false }) {
  const slots = [1, 2, 3];
  return (
    <div className="card-stone flex flex-wrap items-center justify-between gap-3 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#475569]">
          FIFO Queue Tracker
        </span>
        <div className="flex items-center gap-1.5">
          {slots.map((pos) => {
            const isMine = pos === currentRank;
            const isOccupied = pos <= Math.max(totalInQueue, currentRank);
            const lockedSlot = pos === 1 && isLocked;
            return (
              <span
                key={pos}
                className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${
                  lockedSlot
                    ? 'border-[#FDE68A] bg-[#FEFCE8] text-[#92400E]'
                    : isMine
                      ? 'border-[#163052] bg-[#163052] text-white'
                      : isOccupied
                        ? 'border-[#DCD9D0] bg-white text-[#18181B]'
                        : 'border-[#E4E1D8] bg-white/60 text-[#94A3B8]'
                }`}
              >
                <span>#{pos}</span>
                {lockedSlot && <span>LOCKED</span>}
                {isMine && !lockedSlot && <span>YOU</span>}
              </span>
            );
          })}
          {Math.max(totalInQueue, currentRank) > 3 && (
            <span className="font-mono text-[10px] font-semibold text-[#475569]">
              +{Math.max(totalInQueue, currentRank) - 3} more
            </span>
          )}
        </div>
      </div>

      <span className="font-mono text-[10px] text-[#475569]">
        48h timeout / no-show auto-releases to #2
      </span>
    </div>
  );
}

export function HistoryScreen() {
  const { user, notifications, markNotificationRead, refreshNotifications } = useApp();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [history, setHistory] = useState(null);
  const [activeTab, setActiveTab] = useState('requests');
  const [busyListingId, setBusyListingId] = useState('');
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const [reportTarget, setReportTarget] = useState(null);
  const [reportBusy, setReportBusy] = useState(false);
  const [reportError, setReportError] = useState('');

  const applyHistory = useCallback((res, pickDefaultTab) => {
    setLoading(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setError('');
    setHistory(res.data);
    if (pickDefaultTab) {
      const reqTotal =
        res.data.lockedMeetups.length +
        res.data.activeQueues.length +
        res.data.completedPurchases.length;
      if (reqTotal === 0 && res.data.myListings.length > 0) {
        setActiveTab('listings');
      }
    }
  }, []);

  const loadHistory = useCallback(
    async (pickDefaultTab = false) => {
      if (!user) return;
      setLoading(true);
      setError('');
      const res = await services.getMyHistory(user.id);
      applyHistory(res, pickDefaultTab);
    },
    [user, applyHistory]
  );

  useEffect(() => {
    if (!user) return undefined;
    let active = true;
    services.getMyHistory(user.id).then((res) => {
      if (active) applyHistory(res, true);
    });
    return () => {
      active = false;
    };
  }, [user, applyHistory]);

  const handleCancel = async (requestId) => {
    const res = await services.cancelRequest(user.id, { requestId });
    if (!res.ok) {
      setFeedback({ type: 'error', message: res.error });
      return;
    }
    setFeedback({ type: 'success', message: 'Request cancelled and queue slot freed.' });
    await Promise.all([loadHistory(false), refreshNotifications(user.id)]);
  };

  const handleSubmitInspection = async (listingId, checks) => {
    setBusyListingId(listingId);
    const res = await services.submitInspection(user.id, { listingId, checks });
    setBusyListingId('');
    if (!res.ok) {
      setFeedback({ type: 'error', message: res.error });
      return;
    }
    setFeedback({
      type: 'success',
      message: res.data.bothConfirmed
        ? 'Both inspections confirmed! Seller can verify the 4-digit OTP.'
        : 'Inspection checklist confirmed and timestamped.',
    });
    await loadHistory(false);
  };

  const handleNeedHelp = async (listingId) => {
    setBusyListingId(listingId);
    const res = await services.requestHelpOnLockedMeetup(user.id, { listingId });
    setBusyListingId('');
    if (!res.ok) {
      setFeedback({ type: 'error', message: res.error });
      return;
    }
    navigate(`/admin/cases/${res.data.report.id}`);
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
    await loadHistory(false);
  };

  const alreadyReportedListingIds = new Set(
    (history?.myReports || []).map((r) => `${r.listingId}:${r.reportedUserId}`)
  );

  const requestsCount = history
    ? history.lockedMeetups.length + history.activeQueues.length + history.completedPurchases.length
    : 0;

  const tabs = history
    ? [
        { id: 'requests', label: `My Requests (${requestsCount})`, icon: ListOrdered },
        { id: 'listings', label: `My Listings (${history.myListings.length})`, icon: Package },
        { id: 'alerts', label: `Alerts (${notifications.length})`, icon: Bell },
      ]
    : [];

  return (
    <AppShell
      title="History, FIFO Queue & OTP Handover"
      subtitle={`Gender-scoped records for ${user?.fullName} (${user?.gender} Portal)`}
    >
      {loading ? (
        <LoadingState message="Loading your campus history..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => loadHistory(false)} />
      ) : (
        <div className="space-y-5">
          {feedback.message && (
            <ToastBanner
              type={feedback.type}
              message={feedback.message}
              onDismiss={() => setFeedback({ type: '', message: '' })}
            />
          )}

          <div className="card-surface inline-flex flex-wrap items-center gap-1.5 p-2">
            {tabs.map((tab) => {
              const TabIcon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-4 py-2 text-xs font-semibold tabular-nums transition-colors duration-150 ${
                    activeTab === tab.id
                      ? 'bg-[#163052] text-white'
                      : 'text-[#475569] hover:bg-[#F2F0EA] hover:text-[#18181B]'
                  }`}
                >
                  <TabIcon className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {activeTab === 'requests' && (
            <div className="space-y-6">
              {requestsCount === 0 ? (
                <EmptyState
                  icon={HistoryIcon}
                  title="No requests or completed purchases yet"
                  description="Browse the marketplace to join a FIFO request queue or explore ₹0 Donation Box gear."
                  actionLabel="Browse Campus Gear"
                  onAction={() => navigate('/browse')}
                />
              ) : (
                <>
                  {history.lockedMeetups.length > 0 && (
                    <section className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#92400E]">
                          Seller Lock Active · Ready for 4-Digit OTP Handover (
                          {history.lockedMeetups.length})
                        </h2>
                      </div>
                      <div className="space-y-3">
                        {history.lockedMeetups.map(({ request, listing, sellerReportInfo }) => {
                          const reported = alreadyReportedListingIds.has(
                            `${listing.id}:${sellerReportInfo.id}`
                          );
                          return (
                            <div
                              key={request.id}
                              className="card-surface space-y-4 border-t-[3px] border-t-[#163052] p-5"
                            >
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="space-y-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="rounded border border-[#FDE68A] bg-[#FEFCE8] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#92400E]">
                                      RANK #{request.position} · SELLER LOCK
                                    </span>
                                    <span className="font-mono text-[10px] text-[#475569]">
                                      {getCategoryLabel(listing.category)}
                                    </span>
                                  </div>
                                  <Link
                                    to={`/item/${listing.id}`}
                                    className="block font-serif text-lg font-semibold text-[#163052] hover:underline"
                                  >
                                    {listing.itemName}
                                  </Link>
                                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-[#475569]">
                                    <span>
                                      Seller:{' '}
                                      <strong className="text-[#18181B]">
                                        {listing.sellerName}
                                      </strong>{' '}
                                      <span className="font-mono">({listing.sellerPhone})</span>
                                    </span>
                                    <span className="inline-flex items-center gap-1">
                                      <MapPin
                                        className="h-3.5 w-3.5 text-[#163052]"
                                        strokeWidth={1.75}
                                        aria-hidden="true"
                                      />
                                      <strong className="text-[#18181B]">
                                        {listing.meetUpSpot}
                                      </strong>{' '}
                                      ({listing.meetUpTime})
                                    </span>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <Badge status={listing.mode} />
                                  <Badge status="Fixed/Locked" />
                                </div>
                              </div>

                              <FifoTracker
                                currentRank={request.position}
                                totalInQueue={request.position}
                                isLocked
                              />

                              <InspectionChecklistBox
                                inspection={listing.inspection}
                                partyRole="buyer"
                                mode="interactive"
                                busy={busyListingId === listing.id}
                                onSubmit={(checks) => handleSubmitInspection(listing.id, checks)}
                              />

                              {listing.otpCode ? (
                                <OtpBanner listing={listing} />
                              ) : (
                                <div className="flex items-center justify-between gap-3 rounded-lg border border-[#FDE68A] bg-[#FEFCE8] p-3.5 text-xs">
                                  <div className="flex items-center gap-2 text-[#92400E]">
                                    <KeyRound
                                      className="h-4 w-4 shrink-0"
                                      strokeWidth={1.75}
                                      aria-hidden="true"
                                    />
                                    <span>
                                      Waiting for senior to initiate 4-digit OTP handover (10-minute
                                      timer, 3-attempt limit).
                                    </span>
                                  </div>
                                  <Link
                                    to={`/item/${listing.id}`}
                                    className="shrink-0 font-semibold text-[#163052] hover:underline"
                                  >
                                    View Item
                                  </Link>
                                </div>
                              )}

                              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#DCD9D0] pt-2">
                                <div className="flex items-center gap-3">
                                  <Link
                                    to={`/item/${listing.id}`}
                                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#163052] hover:underline"
                                  >
                                    <span>Open Listing &amp; Queue</span>
                                    <ArrowRight
                                      className="h-3.5 w-3.5"
                                      strokeWidth={1.75}
                                      aria-hidden="true"
                                    />
                                  </Link>
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => handleCancel(request.id)}
                                  >
                                    Cancel Request
                                  </Button>
                                </div>
                                <div className="flex items-center gap-2">
                                  <Button
                                    variant="danger"
                                    size="sm"
                                    loading={busyListingId === listing.id}
                                    onClick={() => handleNeedHelp(listing.id)}
                                  >
                                    <LifeBuoy
                                      className="h-3.5 w-3.5"
                                      strokeWidth={1.75}
                                      aria-hidden="true"
                                    />
                                    Need help
                                  </Button>
                                  {!reported && (
                                    <Button
                                      variant="danger-plain"
                                      size="sm"
                                      onClick={() =>
                                        setReportTarget({ user: sellerReportInfo, listing })
                                      }
                                    >
                                      <ShieldAlert
                                        className="h-3.5 w-3.5"
                                        strokeWidth={1.75}
                                        aria-hidden="true"
                                      />
                                      Report Issue
                                    </Button>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  {history.activeQueues.length > 0 && (
                    <section className="space-y-3">
                      <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#163052]">
                        Active FIFO Queue Positions ({history.activeQueues.length})
                      </h2>
                      <div className="space-y-3">
                        {history.activeQueues.map(({ request, listing, sellerReportInfo }) => {
                          const reported = alreadyReportedListingIds.has(
                            `${listing.id}:${sellerReportInfo.id}`
                          );
                          return (
                            <div
                              key={request.id}
                              className="card-surface space-y-3 border-l-[3px] border-l-[#163052] p-4 sm:p-5"
                            >
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div>
                                  <Link
                                    to={`/item/${listing.id}`}
                                    className="font-serif text-base font-semibold text-[#163052] hover:underline"
                                  >
                                    {listing.itemName}
                                  </Link>
                                  <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[#475569]">
                                    RANK <strong>#{request.position}</strong> ·{' '}
                                    {listing.mode === 'Donate'
                                      ? '₹0 FREE'
                                      : formatCurrency(listing.price)}{' '}
                                    · {listing.sellerName} ({listing.sellerYear} Yr{' '}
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
                                      <ShieldAlert
                                        className="h-3.5 w-3.5"
                                        strokeWidth={1.75}
                                        aria-hidden="true"
                                      />
                                      Report Issue
                                    </Button>
                                  )}
                                </div>
                              </div>

                              <FifoTracker
                                currentRank={request.position}
                                totalInQueue={request.position}
                              />
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  {history.completedPurchases.length > 0 && (
                    <section className="space-y-3">
                      <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#15803D]">
                        Completed Handover Summary Cards ({history.completedPurchases.length})
                      </h2>
                      <div className="space-y-3">
                        {history.completedPurchases.map(
                          ({ request, listing, sellerReportInfo }) => {
                            const reported = alreadyReportedListingIds.has(
                              `${listing.id}:${sellerReportInfo.id}`
                            );
                            return (
                              <div
                                key={request.id}
                                className="card-surface space-y-3 border-l-[3px] border-l-[#15803D] p-4"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                  <div className="space-y-1">
                                    <div className="flex items-center gap-2">
                                      <CheckCircle2
                                        className="h-4 w-4 text-[#15803D]"
                                        strokeWidth={1.75}
                                        aria-hidden="true"
                                      />
                                      <Link
                                        to={`/item/${listing.id}`}
                                        className="font-serif text-base font-semibold text-[#18181B] hover:text-[#163052] hover:underline"
                                      >
                                        {listing.itemName}
                                      </Link>
                                    </div>
                                    <div className="font-mono text-[11px] tabular-nums text-[#475569]">
                                      FROM {listing.sellerName} ·{' '}
                                      {listing.mode === 'Donate'
                                        ? '₹0 DONATION'
                                        : formatCurrency(listing.price)}{' '}
                                      · VERIFIED {formatDateTime(listing.completedAt)}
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
                                        Report Issue
                                      </Button>
                                    )}
                                  </div>
                                </div>

                                <InspectionChecklistBox
                                  inspection={listing.inspection}
                                  mode="summary"
                                />
                              </div>
                            );
                          }
                        )}
                      </div>
                    </section>
                  )}
                </>
              )}
            </div>
          )}

          {activeTab === 'listings' && (
            <div className="space-y-4">
              {history.myListings.length === 0 ? (
                <EmptyState
                  icon={Package}
                  title="No listings posted yet"
                  description={
                    user?.year === '1st'
                      ? '2nd–4th year seniors can post academic gear to sell or donate.'
                      : 'Post used academic gear to sell or donate free to juniors.'
                  }
                />
              ) : (
                <div className="space-y-3">
                  {history.myListings.map((listing) => {
                    const targetBuyer = listing.lockedBuyer || listing.completedBuyer;
                    const reported =
                      targetBuyer &&
                      alreadyReportedListingIds.has(`${listing.id}:${targetBuyer.id}`);
                    const isCompleted = listing.status === 'Sold' || listing.status === 'Donated';
                    const isLocked = listing.status === 'Fixed/Locked';

                    return (
                      <div
                        key={listing.id}
                        className={`card-surface border-t-[3px] ${
                          isCompleted ? 'border-t-[#15803D]' : 'border-t-[#163052]'
                        } space-y-3 p-4 sm:p-5`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1">
                            <Link
                              to={`/item/${listing.id}`}
                              className="font-serif text-lg font-semibold text-[#163052] hover:underline"
                            >
                              {listing.itemName}
                            </Link>
                            <div className="font-mono text-[11px] tabular-nums text-[#475569]">
                              {listing.mode === 'Donate'
                                ? '₹0 FREE (DONATION)'
                                : formatCurrency(listing.price)}{' '}
                              · SPOT: {listing.meetUpSpot || 'Campus'} (
                              {listing.meetUpTime || 'TBD'})
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <Badge status={listing.mode} />
                            <Badge status={listing.status} />
                          </div>
                        </div>

                        {!isCompleted && (
                          <FifoTracker
                            currentRank={1}
                            totalInQueue={listing.queueCount}
                            isLocked={isLocked}
                          />
                        )}

                        {isLocked && listing.lockedBuyer && (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#FDE68A] bg-[#FEFCE8] p-3.5 text-xs">
                            <div className="space-y-0.5">
                              <div className="font-bold text-[#92400E]">
                                Seller Lock on #1: {listing.lockedBuyer.name} (
                                {listing.lockedBuyer.year} Yr {listing.lockedBuyer.branch})
                              </div>
                              <div className="font-mono text-[11px] tabular-nums text-[#78350F]">
                                {listing.otpPending
                                  ? `4-DIGIT OTP ACTIVE · ${formatCountdown(listing.otpExpiresAt)} LEFT · ATTEMPTS ${listing.otpAttempts || 0}/3`
                                  : 'Open listing to send 4-digit handover OTP (10m timer)'}
                              </div>
                            </div>
                            <span className="inline-flex items-center gap-1 rounded border border-[#FDE68A] bg-white px-2 py-1 font-mono text-[10px] font-semibold text-[#92400E]">
                              <AlertTriangle
                                className="h-3 w-3"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                              3 wrong OTPs = 7d block
                            </span>
                          </div>
                        )}

                        {isCompleted && (
                          <div className="space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] p-3 text-xs">
                              <div className="flex items-center gap-2 font-mono font-semibold text-[#15803D]">
                                <CheckCircle2
                                  className="h-4 w-4 shrink-0"
                                  strokeWidth={1.75}
                                  aria-hidden="true"
                                />
                                <span>
                                  HANDOVER SUMMARY ({listing.status.toUpperCase()})
                                  {listing.completedBuyer
                                    ? ` · TO ${listing.completedBuyer.name}`
                                    : ''}
                                </span>
                              </div>
                              <span className="font-mono text-[11px] tabular-nums text-[#475569]">
                                {formatDateTime(listing.completedAt)}
                              </span>
                            </div>
                            <InspectionChecklistBox
                              inspection={listing.inspection}
                              mode="summary"
                            />
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#DCD9D0] pt-2">
                          <Link
                            to={`/item/${listing.id}`}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#163052] hover:underline"
                          >
                            <span>
                              {isLocked
                                ? 'Complete Inspection & Verify OTP'
                                : 'Manage Queue & Details'}
                            </span>
                            <ArrowRight
                              className="h-3.5 w-3.5"
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                          </Link>

                          <div className="flex items-center gap-2">
                            {isLocked && (
                              <Button
                                variant="danger"
                                size="sm"
                                loading={busyListingId === listing.id}
                                onClick={() => handleNeedHelp(listing.id)}
                              >
                                <LifeBuoy
                                  className="h-3.5 w-3.5"
                                  strokeWidth={1.75}
                                  aria-hidden="true"
                                />
                                Need help
                              </Button>
                            )}
                            {targetBuyer && !reported && (
                              <Button
                                variant="danger-plain"
                                size="sm"
                                onClick={() => setReportTarget({ user: targetBuyer, listing })}
                              >
                                <ShieldAlert
                                  className="h-3.5 w-3.5"
                                  strokeWidth={1.75}
                                  aria-hidden="true"
                                />
                                Report Issue
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'alerts' && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-[#163052]" strokeWidth={1.75} aria-hidden="true" />
                <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
                  Portal Notifications ({notifications.length})
                </h2>
              </div>
              {notifications.length === 0 ? (
                <EmptyState title="No notifications yet" />
              ) : (
                <div className="space-y-2">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`card-surface flex items-start justify-between gap-3 p-3.5 ${
                        !n.read ? 'border-l-[3px] border-l-[#163052] bg-[#EFF3F8]/50' : ''
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="text-xs font-bold text-[#18181B]">{n.title}</div>
                        <p className="text-xs text-[#475569]">{n.message}</p>
                        <div className="font-mono text-[10px] tabular-nums text-[#64748B]">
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
