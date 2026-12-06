import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Lock,
  MapPin,
  Phone,
  Clock,
  Users,
  KeyRound,
  ShieldAlert,
  UserX,
  CheckCircle2,
  AlertTriangle,
  LifeBuoy,
} from 'lucide-react';
import * as services from '../../services';
import { useApp } from '../../state/AppContext';
import {
  formatCurrency,
  formatDateTime,
  getCategoryLabel,
  normalizeHallTicket,
  normalizeRegId,
} from '../../lib/format';
import { AppShell } from '../components/AppShell';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { ErrorState, LoadingState } from '../components/EmptyState';
import { TextInput } from '../components/FormField';
import { InspectionChecklistBox } from '../components/InspectionChecklistBox';
import { OtpBanner } from '../components/OtpBanner';
import { ReportModal } from '../components/ReportModal';
import { ToastBanner } from '../components/ToastBanner';

function isBothConfirmed(inspection) {
  return Boolean(
    inspection?.seller?.matchesPhoto &&
    inspection?.seller?.working &&
    inspection?.seller?.noDamage &&
    inspection?.seller?.confirmedAt &&
    inspection?.buyer?.matchesPhoto &&
    inspection?.buyer?.working &&
    inspection?.buyer?.noDamage &&
    inspection?.buyer?.confirmedAt
  );
}

export function ItemDetailScreen() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, refreshNotifications, refreshSession } = useApp();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState(null);

  const [verificationId, setVerificationId] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const [reportOpen, setReportOpen] = useState(false);
  const [reportBusy, setReportBusy] = useState(false);
  const [reportError, setReportError] = useState('');

  const loadItem = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    const res = await services.getListingById(user.id, id);
    setLoading(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setData(res.data);
  }, [user, id]);

  useEffect(() => {
    if (!user) return undefined;
    let active = true;
    services.getListingById(user.id, id).then((res) => {
      if (!active) return;
      setLoading(false);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setError('');
      setData(res.data);
    });
    return () => {
      active = false;
    };
  }, [user, id]);

  const runAction = async (fn, successMessage) => {
    setActionBusy(true);
    setFeedback({ type: '', message: '' });
    const res = await fn();
    setActionBusy(false);

    if (!res.ok) {
      setFeedback({ type: 'error', message: res.error });
      await loadItem();
      return res;
    }
    if (successMessage) {
      setFeedback({ type: 'success', message: successMessage });
    }
    await Promise.all([loadItem(), refreshNotifications(user.id)]);
    return res;
  };

  const handleRequestItem = async (e) => {
    e.preventDefault();
    await runAction(
      () => services.requestItem(user.id, { listingId: id, verificationId }),
      'Added to FIFO queue. You will be notified when the seller responds.'
    );
    setVerificationId('');
  };

  const handleCancelRequest = async (requestId) => {
    await runAction(
      () => services.cancelRequest(user.id, { requestId }),
      'Your request was cancelled and your slot is now free.'
    );
  };

  const handleAcceptFirst = async (requestId) => {
    await runAction(
      () => services.acceptRequest(user.id, { listingId: id, requestId }),
      'Item locked ("Fixed") to buyer #1. Meet-up details shared with the buyer.'
    );
  };

  const handleNoShow = async () => {
    await runAction(
      () => services.rejectNoShow(user.id, { listingId: id }),
      'Buyer moved out of slot (no penalty). Queue updated.'
    );
    setOtpInput('');
  };

  const handleSubmitInspection = async (checks) => {
    const res = await runAction(() =>
      services.submitInspection(user.id, { listingId: id, checks })
    );
    if (res.ok) {
      setFeedback({
        type: 'success',
        message: res.data.bothConfirmed
          ? 'Both Seller and Buyer inspections confirmed! 4-digit OTP entry is now unlocked.'
          : 'Your inspection checklist was saved. Waiting for counterparty confirmation.',
      });
    }
  };

  const handleSendOtp = async () => {
    await runAction(
      () => services.sendOtp(user.id, { listingId: id }),
      '4-digit handover OTP sent to the locked buyer (valid for 10 minutes).'
    );
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    const res = await runAction(() =>
      services.verifyOtp(user.id, { listingId: id, otp: otpInput })
    );
    if (res.ok) {
      if (res.data.outcome === 'completed') {
        setFeedback({
          type: 'success',
          message: 'Handover verified! Item marked complete and recorded in both histories.',
        });
      } else if (res.data.outcome === 'blocked_and_reassigned') {
        setFeedback({
          type: 'warning',
          message:
            '3 wrong OTP attempts recorded. Buyer received a 7-day request block + Admin flag, and the item moved to the next queue buyer.',
        });
        await refreshSession({ silent: true });
      }
      setOtpInput('');
    }
  };

  const handleNeedHelp = async () => {
    setActionBusy(true);
    setFeedback({ type: '', message: '' });
    const res = await services.requestHelpOnLockedMeetup(user.id, { listingId: id });
    setActionBusy(false);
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
    setReportOpen(false);
    setFeedback({
      type: 'success',
      message: `Report submitted (${res.data.report.urgency} urgency) to NEC Anti-Ragging Admin.`,
    });
    await loadItem();
  };

  const listing = data?.listing;
  const queue = data?.queue || [];
  const myActiveRequest = data?.myActiveRequest;
  const isSeller = listing?.sellerId === user?.id;
  const isLockedBuyer = listing?.lockedBuyerId === user?.id;
  const isLockedMeetupParticipant =
    listing?.status === 'Fixed/Locked' && (isSeller || isLockedBuyer);
  const bothInspected = isBothConfirmed(listing?.inspection);
  const hasPrivateAccess = Boolean(listing?.meetUpSpot);
  const firstPending = queue.find((q) => q.status === 'pending');
  const lockedEntry = queue.find((q) => q.status === 'locked');
  const nextUpAfterLocked = queue.find((q) => q.status === 'pending');

  return (
    <AppShell>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/browse"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#163052] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          Back to Marketplace
        </Link>

        <div className="flex items-center gap-2">
          {isLockedMeetupParticipant && (
            <Button variant="danger" size="sm" loading={actionBusy} onClick={handleNeedHelp}>
              <LifeBuoy className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Need help
            </Button>
          )}
          {data?.reportableTarget && !data?.alreadyReported && (
            <Button variant="danger-outline" size="sm" onClick={() => setReportOpen(true)}>
              <ShieldAlert className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Report Issue
            </Button>
          )}
          {data?.alreadyReported && (
            <span className="font-mono text-[11px] font-medium text-[#475569]">REPORT LOGGED</span>
          )}
        </div>
      </div>

      {loading ? (
        <LoadingState message="Loading listing and FIFO queue..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadItem} />
      ) : (
        <div className="space-y-5">
          {feedback.message && (
            <ToastBanner
              type={feedback.type}
              message={feedback.message}
              onDismiss={() => setFeedback({ type: '', message: '' })}
            />
          )}

          {isLockedBuyer && listing.status === 'Fixed/Locked' && listing.otpCode && (
            <OtpBanner listing={listing} />
          )}

          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
            <div className="card-surface overflow-hidden lg:col-span-7">
              <div className="aspect-[16/10] border-b border-[#DCD9D0] bg-[#F2F0EA]">
                <img
                  src={listing.photoDataUrl}
                  alt={listing.itemName}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="space-y-4 p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#163052]">
                      {getCategoryLabel(listing.category)} · {listing.usage} used
                    </span>
                    <h1 className="font-serif text-2xl font-semibold text-[#18181B] sm:text-3xl">
                      {listing.itemName}
                    </h1>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Badge status={listing.mode} />
                    <Badge status={listing.status} />
                  </div>
                </div>

                <div className="flex items-baseline gap-3 tabular-nums">
                  <span
                    className={`text-2xl font-bold ${
                      listing.mode === 'Donate' ? 'text-[#15803D]' : 'text-[#18181B]'
                    }`}
                  >
                    {listing.mode === 'Donate'
                      ? '₹0 FREE (Donation)'
                      : formatCurrency(listing.price)}
                  </span>
                  {listing.originalPrice > 0 && listing.mode === 'Sell' && (
                    <span className="text-sm text-[#64748B] line-through">
                      {formatCurrency(listing.originalPrice)}
                    </span>
                  )}
                </div>

                {listing.description && (
                  <p className="text-sm leading-relaxed text-[#475569]">{listing.description}</p>
                )}

                <div className="space-y-3 border-t border-[#DCD9D0] pt-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
                      Seller &amp; Meet-up Privacy
                    </h2>
                    <span className="rounded border border-[#CBD5E1] bg-[#EFF3F8] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#163052]">
                      {listing.sellerBranch} · {listing.sellerYear} YR
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-[#18181B]">{listing.sellerName}</div>

                  {hasPrivateAccess ? (
                    <div className="space-y-2 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] p-4 text-xs text-[#15803D]">
                      <div className="flex items-center gap-2">
                        <MapPin
                          className="h-4 w-4 shrink-0"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <span>
                          <strong>Meet-up Spot:</strong> {listing.meetUpSpot} ({listing.meetUpTime})
                        </span>
                      </div>
                      <div className="flex items-center gap-2 font-mono tabular-nums">
                        <Phone className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        <span>
                          <strong>Phone:</strong> {listing.sellerPhone} · <strong>Room:</strong>{' '}
                          {listing.sellerBlock} {listing.sellerClassNo}-{listing.sellerSection}
                        </span>
                      </div>
                      {listing.status === 'Fixed/Locked' && listing.lockedAt && (
                        <div className="pt-1 font-mono text-[11px] tabular-nums text-[#475569]">
                          Locked {formatDateTime(listing.lockedAt)} · Auto-releases after 48h if
                          incomplete (no penalty).
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="card-stone flex items-start gap-2.5 p-3.5 text-xs text-[#475569]">
                      <Lock
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#163052]"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span>
                        Seller phone number, classroom, and campus meet-up spot remain hidden for
                        privacy and unlock only for the locked buyer (#1).
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-4 lg:col-span-5">
              {!isSeller && (
                <div className="card-surface space-y-4 border-t-[3px] border-t-[#163052] p-5">
                  <h2 className="font-serif text-lg font-semibold text-[#18181B]">
                    Request &amp; Queue Status
                  </h2>

                  {myActiveRequest ? (
                    <div className="space-y-3">
                      <div className="card-stone space-y-1.5 p-3.5">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs font-semibold tabular-nums text-[#18181B]">
                            QUEUE RANK #{myActiveRequest.position}
                          </span>
                          <Badge status={myActiveRequest.status} />
                        </div>
                        <p className="text-xs leading-relaxed text-[#475569]">
                          {myActiveRequest.status === 'locked'
                            ? 'Item has Seller Lock to you. Complete the inspection checklist on campus and share your 4-digit OTP after verification.'
                            : 'Waiting in strict FIFO order. You will advance automatically if #1 is rejected, misses handover, or exceeds the 48-hour lock timeout.'}
                        </p>
                      </div>

                      {isLockedBuyer && listing.status === 'Fixed/Locked' && (
                        <InspectionChecklistBox
                          inspection={listing.inspection}
                          partyRole="buyer"
                          mode="interactive"
                          busy={actionBusy}
                          onSubmit={handleSubmitInspection}
                        />
                      )}

                      <Button
                        variant="secondary"
                        size="sm"
                        fullWidth
                        loading={actionBusy}
                        onClick={() => handleCancelRequest(myActiveRequest.id)}
                      >
                        Cancel My Request (Free Slot)
                      </Button>
                    </div>
                  ) : listing.status === 'Available' ? (
                    <form onSubmit={handleRequestItem} className="space-y-3">
                      <TextInput
                        id="buyer-verification-id"
                        label={
                          user?.year === '1st'
                            ? 'Confirm Registration ID (12 characters)'
                            : 'Registration ID (12 chars) or Hall Ticket No.'
                        }
                        required
                        maxLength={user?.year === '1st' ? 12 : undefined}
                        className="font-mono tracking-wide"
                        placeholder={
                          user?.year === '1st'
                            ? user.regId
                            : `${user?.regId}${user?.hallTicketNo ? ` or ${user.hallTicketNo}` : ''}`
                        }
                        value={verificationId}
                        onChange={(e) =>
                          setVerificationId(
                            user?.year === '1st'
                              ? normalizeRegId(e.target.value)
                              : normalizeHallTicket(e.target.value)
                          )
                        }
                        helper={
                          user?.year === '1st'
                            ? '1st-year buyers verify with Registration ID only. Max 2 active requests allowed.'
                            : 'Verify with your Registration ID or Hall Ticket No. Max 2 active requests allowed.'
                        }
                      />
                      <Button type="submit" variant="primary" fullWidth loading={actionBusy}>
                        Request Item (Join FIFO Queue)
                      </Button>
                    </form>
                  ) : (listing.status === 'Sold' || listing.status === 'Donated') &&
                    hasPrivateAccess ? (
                    <div className="space-y-3">
                      <div className="space-y-1.5 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#15803D]">
                            Handover Summary · Verified OTP
                          </span>
                          <Badge status={listing.status} />
                        </div>
                        <div className="font-mono text-xs tabular-nums text-[#18181B]">
                          Completed {formatDateTime(listing.completedAt)}
                        </div>
                      </div>
                      <InspectionChecklistBox inspection={listing.inspection} mode="summary" />
                    </div>
                  ) : (
                    <p className="text-xs text-[#475569]">
                      This listing is currently <strong>{listing.status}</strong> and is not
                      accepting new requests.
                    </p>
                  )}
                </div>
              )}

              {isSeller && (
                <div className="card-surface space-y-4 border-t-[3px] border-t-[#163052] p-5">
                  <div className="flex items-center justify-between">
                    <h2 className="font-serif text-lg font-semibold text-[#18181B]">
                      Seller Handover Controls
                    </h2>
                    <Badge status={listing.status} />
                  </div>

                  {listing.status === 'Available' && (
                    <div className="space-y-3">
                      {firstPending ? (
                        <div className="space-y-3 rounded-lg border border-[#CBD5E1] bg-[#EFF3F8] p-4">
                          <div className="space-y-0.5">
                            <div className="text-xs font-bold text-[#18181B]">
                              Next in Queue (#1): {firstPending.buyerName}
                            </div>
                            <div className="font-mono text-[11px] tabular-nums text-[#475569]">
                              {firstPending.buyerYear} Yr {firstPending.buyerBranch} · ID:{' '}
                              {firstPending.verificationIdUsed}
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <Button
                              variant="primary"
                              size="sm"
                              loading={actionBusy}
                              onClick={() => handleAcceptFirst(firstPending.id)}
                            >
                              Accept #1 &amp; Lock Item
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              loading={actionBusy}
                              onClick={handleNoShow}
                            >
                              Reject #1
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-[#475569]">
                          No buyers in queue yet. When a student requests this item, you can lock #1
                          here.
                        </p>
                      )}
                    </div>
                  )}

                  {listing.status === 'Fixed/Locked' && lockedEntry && (
                    <div className="space-y-4">
                      <div className="space-y-1 rounded-lg border border-[#FDE68A] bg-[#FEFCE8] p-3.5 text-xs">
                        <div className="font-bold text-[#92400E]">
                          Seller Lock on #1: {lockedEntry.buyerName} ({lockedEntry.buyerYear} Yr{' '}
                          {lockedEntry.buyerBranch})
                        </div>
                        <div className="font-mono text-[11px] tabular-nums text-[#78350F]">
                          REG: {lockedEntry.buyerRegId}
                          {lockedEntry.buyerHallTicket
                            ? ` · HT: ${lockedEntry.buyerHallTicket}`
                            : ''}
                        </div>
                      </div>

                      <InspectionChecklistBox
                        inspection={listing.inspection}
                        partyRole="seller"
                        mode="interactive"
                        busy={actionBusy}
                        onSubmit={handleSubmitInspection}
                      />

                      <div className="space-y-3">
                        <Button
                          variant={listing.otpPending ? 'secondary' : 'primary'}
                          fullWidth
                          loading={actionBusy}
                          onClick={handleSendOtp}
                        >
                          <KeyRound className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                          {listing.otpPending
                            ? 'Resend 4-Digit Handover OTP (10m Timer)'
                            : 'Initiate Handover / Send 4-Digit OTP'}
                        </Button>

                        {listing.otpPending && (
                          <form
                            onSubmit={handleVerifyOtp}
                            className="space-y-3 border-t border-[#DCD9D0] pt-3"
                          >
                            {!bothInspected && (
                              <div className="rounded-lg border border-[#FDE68A] bg-[#FEFCE8] p-2.5 text-[11px] font-medium text-[#92400E]">
                                Both Seller and Buyer must confirm the 3-point inspection checklist
                                above before OTP verification is enabled.
                              </div>
                            )}
                            <TextInput
                              id="seller-otp-input"
                              label="Enter Buyer's 4-Digit OTP"
                              inputMode="numeric"
                              maxLength={4}
                              disabled={!bothInspected}
                              placeholder="----"
                              className="text-center font-mono text-lg font-bold tabular-nums tracking-[0.35em]"
                              value={otpInput}
                              onChange={(e) =>
                                setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 4))
                              }
                            />
                            <div className="flex items-start gap-2 rounded-lg border border-[#FDE68A] bg-[#FEFCE8] p-2.5 text-[11px] text-[#92400E]">
                              <AlertTriangle
                                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                              <span className="font-mono">
                                Attempts used: {listing.otpAttempts || 0} / 3. 3 wrong attempts
                                trigger a 7-day request block + Admin flag and auto-fallback to #2.
                              </span>
                            </div>
                            <Button
                              type="submit"
                              variant="primary"
                              fullWidth
                              disabled={!bothInspected}
                              loading={actionBusy}
                            >
                              <CheckCircle2
                                className="h-4 w-4"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                              Verify OTP &amp; Mark {listing.mode === 'Donate' ? 'Donated' : 'Sold'}
                            </Button>
                          </form>
                        )}
                      </div>

                      <div className="border-t border-[#DCD9D0] pt-3">
                        <Button
                          variant="danger-outline"
                          size="sm"
                          fullWidth
                          loading={actionBusy}
                          onClick={handleNoShow}
                        >
                          <UserX className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                          {nextUpAfterLocked
                            ? `Buyer No-Show Fallback · Move to #2 (${nextUpAfterLocked.buyerName})`
                            : 'Buyer No-Show / Reject & Reopen Item'}
                        </Button>
                      </div>
                    </div>
                  )}

                  {(listing.status === 'Sold' || listing.status === 'Donated') && (
                    <div className="space-y-3">
                      <div className="space-y-1.5 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#15803D]">
                            Handover Summary · Verified OTP
                          </span>
                          <Badge status={listing.status} />
                        </div>
                        <div className="font-mono text-xs tabular-nums text-[#18181B]">
                          Completed {formatDateTime(listing.completedAt)}
                        </div>
                      </div>
                      <InspectionChecklistBox inspection={listing.inspection} mode="summary" />
                    </div>
                  )}
                </div>
              )}

              <div className="card-surface space-y-3.5 border-t-[3px] border-t-[#163052] p-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Users
                      className="h-4 w-4 text-[#163052]"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <h2 className="font-serif text-base font-semibold text-[#18181B]">
                      Strict FIFO Request Queue ({queue.length})
                    </h2>
                  </div>
                  <span className="font-mono text-[10px] font-semibold uppercase text-[#475569]">
                    #1 SELLER LOCK
                  </span>
                </div>

                <div className="card-stone px-3 py-2 font-mono text-[11px] text-[#475569]">
                  No-show fallback &amp; 48h timeout: #2 promotes automatically without penalty.
                </div>

                {queue.length === 0 ? (
                  <p className="text-xs text-[#475569]">No active requests in queue.</p>
                ) : (
                  <ol className="space-y-2.5">
                    {queue.map((req) => (
                      <li
                        key={req.id}
                        className={`flex items-start gap-3 rounded-lg border p-3.5 text-xs ${
                          req.status === 'locked'
                            ? 'border-[#FDE68A] bg-[#FEFCE8]'
                            : 'border-[#E4E1D8] bg-[#F2F0EA]'
                        }`}
                      >
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded font-mono text-[11px] font-bold tabular-nums ${
                            req.status === 'locked'
                              ? 'bg-[#92400E] text-white'
                              : 'border border-[#DCD9D0] bg-white text-[#18181B]'
                          }`}
                        >
                          #{req.position}
                        </span>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate font-semibold text-[#18181B]">
                              {req.buyerName}
                            </span>
                            <Badge status={req.status} />
                          </div>
                          <div className="font-mono text-[11px] tabular-nums text-[#475569]">
                            {req.buyerYear} Yr {req.buyerBranch}
                            {req.buyerRegId ? ` · ${req.buyerRegId}` : ''}
                          </div>
                          <div className="flex items-center gap-1 font-mono text-[10px] text-[#64748B]">
                            <Clock className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                            <span>{formatDateTime(req.createdAt)}</span>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <ReportModal
        open={reportOpen}
        targetUser={data?.reportableTarget}
        listing={listing}
        loading={reportBusy}
        error={reportError}
        onSubmit={handleSubmitReport}
        onClose={() => {
          setReportOpen(false);
          setReportError('');
        }}
      />
    </AppShell>
  );
}
