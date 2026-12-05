import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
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
import { OtpBanner } from '../components/OtpBanner';
import { ReportModal } from '../components/ReportModal';
import { ToastBanner } from '../components/ToastBanner';

export function ItemDetailScreen() {
  const { id } = useParams();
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

  const loadItem = async () => {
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
  };

  useEffect(() => {
    loadItem();
  }, [user?.id, id]);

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
        await refreshSession();
      }
      setOtpInput('');
    }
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
  const hasPrivateAccess = Boolean(listing?.meetUpSpot);
  const firstPending = queue.find((q) => q.status === 'pending');
  const lockedEntry = queue.find((q) => q.status === 'locked');
  const nextUpAfterLocked = queue.find((q) => q.status === 'pending');

  return (
    <AppShell>
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/browse"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#163052] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          Back to Marketplace
        </Link>

        {data?.reportableTarget && !data?.alreadyReported && (
          <Button variant="danger-outline" size="sm" onClick={() => setReportOpen(true)}>
            <ShieldAlert className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            Report Issue
          </Button>
        )}
        {data?.alreadyReported && (
          <span className="font-mono text-[11px] font-medium text-[#475569]">
            REPORT LOGGED
          </span>
        )}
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

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 card-surface overflow-hidden">
              <div className="aspect-[16/10] bg-[#F2F0EA] border-b border-[#DCD9D0]">
                <img
                  src={listing.photoDataUrl}
                  alt={listing.itemName}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#163052]">
                      {getCategoryLabel(listing.category)} · {listing.usage} used
                    </span>
                    <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#18181B]">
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
                    {listing.mode === 'Donate' ? '₹0 FREE (Donation)' : formatCurrency(listing.price)}
                  </span>
                  {listing.originalPrice > 0 && listing.mode === 'Sell' && (
                    <span className="text-sm text-[#64748B] line-through">
                      {formatCurrency(listing.originalPrice)}
                    </span>
                  )}
                </div>

                {listing.description && (
                  <p className="text-sm text-[#475569] leading-relaxed">{listing.description}</p>
                )}

                <div className="pt-4 border-t border-[#DCD9D0] space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
                      Seller &amp; Meet-up Privacy
                    </h2>
                    <span className="px-2 py-0.5 rounded bg-[#EDF2F7] border border-[#C7D3E3] font-mono text-[11px] font-semibold text-[#163052]">
                      {listing.sellerBranch} · {listing.sellerYear} YR
                    </span>
                  </div>
                  <div className="text-sm text-[#18181B] font-semibold">{listing.sellerName}</div>

                  {hasPrivateAccess ? (
                    <div className="rounded-lg border border-[#BBF7D0] bg-[#ECFDF5] p-4 space-y-2 text-xs text-[#15803D]">
                      <div className="flex items-center gap-2">
                        <MapPin className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        <span>
                          <strong>Meet-up Spot:</strong> {listing.meetUpSpot} ({listing.meetUpTime})
                        </span>
                      </div>
                      <div className="flex items-center gap-2 font-mono tabular-nums">
                        <Phone className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        <span>
                          <strong>Phone:</strong> {listing.sellerPhone} ·{' '}
                          <strong>Room:</strong> {listing.sellerBlock} {listing.sellerClassNo}-
                          {listing.sellerSection}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="card-stone p-3.5 flex items-start gap-2.5 text-xs text-[#475569]">
                      <Lock className="w-4 h-4 text-[#163052] shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
                      <span>
                        Seller phone number, classroom, and campus meet-up spot remain hidden for privacy and unlock only for the locked buyer (#1).
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-4">
              {!isSeller && (
                <div className="card-surface border-t-[3px] border-t-[#163052] p-5 space-y-4">
                  <h2 className="font-serif text-lg font-semibold text-[#18181B]">
                    Request &amp; Queue Status
                  </h2>

                  {myActiveRequest ? (
                    <div className="space-y-3">
                      <div className="card-stone p-3.5 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs font-semibold text-[#18181B] tabular-nums">
                            QUEUE RANK #{myActiveRequest.position}
                          </span>
                          <Badge status={myActiveRequest.status} />
                        </div>
                        <p className="text-xs text-[#475569] leading-relaxed">
                          {myActiveRequest.status === 'locked'
                            ? 'Item has Seller Lock to you. Meet the seller in person and share your 4-digit OTP after inspection.'
                            : 'Waiting in strict FIFO order. You will advance automatically if #1 is rejected or misses handover.'}
                        </p>
                      </div>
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
                  ) : (
                    <p className="text-xs text-[#475569]">
                      This listing is currently <strong>{listing.status}</strong> and is not accepting new requests.
                    </p>
                  )}
                </div>
              )}

              {isSeller && (
                <div className="card-surface border-t-[3px] border-t-[#163052] p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-serif text-lg font-semibold text-[#18181B]">
                      Seller Handover Controls
                    </h2>
                    <Badge status={listing.status} />
                  </div>

                  {listing.status === 'Available' && (
                    <div className="space-y-3">
                      {firstPending ? (
                        <div className="rounded-lg border border-[#C7D3E3] bg-[#EDF2F7] p-4 space-y-3">
                          <div className="space-y-0.5">
                            <div className="text-xs font-bold text-[#18181B]">
                              Next in Queue (#1): {firstPending.buyerName}
                            </div>
                            <div className="font-mono text-[11px] text-[#475569] tabular-nums">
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
                          No buyers in queue yet. When a student requests this item, you can lock #1 here.
                        </p>
                      )}
                    </div>
                  )}

                  {listing.status === 'Fixed/Locked' && lockedEntry && (
                    <div className="space-y-4">
                      <div className="rounded-lg border border-[#FDE68A] bg-[#FEFCE8] p-3.5 space-y-1 text-xs">
                        <div className="font-bold text-[#92400E]">
                          Seller Lock on #1: {lockedEntry.buyerName} ({lockedEntry.buyerYear} Yr{' '}
                          {lockedEntry.buyerBranch})
                        </div>
                        <div className="font-mono text-[11px] text-[#78350F] tabular-nums">
                          REG: {lockedEntry.buyerRegId}
                          {lockedEntry.buyerHallTicket ? ` · HT: ${lockedEntry.buyerHallTicket}` : ''}
                        </div>
                      </div>

                      <div className="space-y-3">
                        <Button
                          variant={listing.otpPending ? 'secondary' : 'primary'}
                          fullWidth
                          loading={actionBusy}
                          onClick={handleSendOtp}
                        >
                          <KeyRound className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                          {listing.otpPending
                            ? 'Resend 4-Digit Handover OTP (10m Timer)'
                            : 'Initiate Handover / Send 4-Digit OTP'}
                        </Button>

                        {listing.otpPending && (
                          <form
                            onSubmit={handleVerifyOtp}
                            className="pt-3 space-y-3 border-t border-[#DCD9D0]"
                          >
                            <TextInput
                              id="seller-otp-input"
                              label="Enter Buyer's 4-Digit OTP"
                              inputMode="numeric"
                              maxLength={4}
                              placeholder="----"
                              className="text-center font-mono text-lg font-bold tracking-[0.35em] tabular-nums"
                              value={otpInput}
                              onChange={(e) =>
                                setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 4))
                              }
                            />
                            <div className="rounded-lg border border-[#FDE68A] bg-[#FEFCE8] p-2.5 flex items-start gap-2 text-[11px] text-[#92400E]">
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
                              <span className="font-mono">
                                Attempts used: {listing.otpAttempts || 0} / 3. 3 wrong attempts trigger a 7-day request block + Admin flag and auto-fallback to #2.
                              </span>
                            </div>
                            <Button type="submit" variant="primary" fullWidth loading={actionBusy}>
                              <CheckCircle2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                              Verify OTP &amp; Mark {listing.mode === 'Donate' ? 'Donated' : 'Sold'}
                            </Button>
                          </form>
                        )}
                      </div>

                      <div className="pt-3 border-t border-[#DCD9D0]">
                        <Button
                          variant="danger-outline"
                          size="sm"
                          fullWidth
                          loading={actionBusy}
                          onClick={handleNoShow}
                        >
                          <UserX className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                          {nextUpAfterLocked
                            ? `Buyer No-Show Fallback · Move to #2 (${nextUpAfterLocked.buyerName})`
                            : 'Buyer No-Show / Reject & Reopen Item'}
                        </Button>
                      </div>
                    </div>
                  )}

                  {(listing.status === 'Sold' || listing.status === 'Donated') && (
                    <div className="rounded-lg border border-[#BBF7D0] bg-[#ECFDF5] p-4 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#15803D]">
                          Handover Summary · Verified OTP
                        </span>
                        <Badge status={listing.status} />
                      </div>
                      <div className="font-mono text-xs text-[#18181B] tabular-nums">
                        Completed {formatDateTime(listing.completedAt)}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="card-surface border-t-[3px] border-t-[#163052] p-5 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#163052]" strokeWidth={1.75} aria-hidden="true" />
                    <h2 className="font-serif text-base font-semibold text-[#18181B]">
                      Strict FIFO Request Queue ({queue.length})
                    </h2>
                  </div>
                  <span className="font-mono text-[10px] font-semibold uppercase text-[#475569]">
                    #1 SELLER LOCK
                  </span>
                </div>

                <div className="card-stone px-3 py-2 font-mono text-[11px] text-[#475569]">
                  No-show fallback: if #1 cancels or misses meetup, #2 promotes automatically.
                </div>

                {queue.length === 0 ? (
                  <p className="text-xs text-[#475569]">No active requests in queue.</p>
                ) : (
                  <ol className="space-y-2.5">
                    {queue.map((req) => (
                      <li
                        key={req.id}
                        className={`rounded-lg border p-3.5 text-xs flex items-start gap-3 ${
                          req.status === 'locked'
                            ? 'border-[#FDE68A] bg-[#FEFCE8]'
                            : 'border-[#E4E1D8] bg-[#F2F0EA]'
                        }`}
                      >
                        <span
                          className={`w-7 h-7 rounded flex items-center justify-center font-mono text-[11px] font-bold shrink-0 tabular-nums ${
                            req.status === 'locked'
                              ? 'bg-[#92400E] text-white'
                              : 'bg-white border border-[#DCD9D0] text-[#18181B]'
                          }`}
                        >
                          #{req.position}
                        </span>
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#18181B] truncate">
                              {req.buyerName}
                            </span>
                            <Badge status={req.status} />
                          </div>
                          <div className="font-mono text-[11px] text-[#475569] tabular-nums">
                            {req.buyerYear} Yr {req.buyerBranch}
                            {req.buyerRegId ? ` · ${req.buyerRegId}` : ''}
                          </div>
                          <div className="flex items-center gap-1 font-mono text-[10px] text-[#64748B]">
                            <Clock className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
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
