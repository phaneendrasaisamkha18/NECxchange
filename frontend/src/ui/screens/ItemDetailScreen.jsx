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
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F766E] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to Marketplace
        </Link>

        {data?.reportableTarget && !data?.alreadyReported && (
          <Button variant="danger-outline" size="sm" onClick={() => setReportOpen(true)}>
            <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
            Report Student
          </Button>
        )}
        {data?.alreadyReported && (
          <span className="text-xs font-medium text-[#64748B]">Report already submitted</span>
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
              <div className="aspect-[16/10] bg-[#F1F5F9] border-b border-[#DCE4EE]">
                <img
                  src={listing.photoDataUrl}
                  alt={listing.itemName}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#0F766E]">
                      {getCategoryLabel(listing.category)} · {listing.usage} used
                    </span>
                    <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A]">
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
                      listing.mode === 'Donate' ? 'text-[#059669]' : 'text-[#0F766E]'
                    }`}
                  >
                    {listing.mode === 'Donate' ? 'Free (Donation)' : formatCurrency(listing.price)}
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

                <div className="pt-4 border-t border-[#E2E8F0] space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                      Seller &amp; Meet-up Details
                    </h2>
                    <span className="px-2 py-0.5 rounded bg-[#E0F2FE] border border-[#BAE6FD] text-xs font-bold text-[#0369A1]">
                      {listing.sellerBranch} · {listing.sellerYear} Year
                    </span>
                  </div>
                  <div className="text-sm text-[#0F172A] font-bold">{listing.sellerName}</div>

                  {hasPrivateAccess ? (
                    <div className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] p-4 space-y-2 text-xs text-[#064E3B]">
                      <div className="flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-[#059669] shrink-0" aria-hidden="true" />
                        <span>
                          <strong>Meet-up Spot:</strong> {listing.meetUpSpot} ({listing.meetUpTime})
                        </span>
                      </div>
                      <div className="flex items-center gap-2 tabular-nums">
                        <Phone className="w-4 h-4 text-[#059669] shrink-0" aria-hidden="true" />
                        <span>
                          <strong>Phone:</strong> {listing.sellerPhone} ·{' '}
                          <strong>Room:</strong> {listing.sellerBlock} {listing.sellerClassNo}-
                          {listing.sellerSection}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-lg border border-[#DCE4EE] bg-[#F8FAFC] p-3.5 flex items-start gap-2.5 text-xs text-[#475569]">
                      <Lock className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" aria-hidden="true" />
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
                <div className="card-surface border-t-4 border-t-[#0F766E] p-5 space-y-4">
                  <h2 className="text-sm font-bold text-[#0F172A]">Request &amp; Queue Status</h2>

                  {myActiveRequest ? (
                    <div className="space-y-3">
                      <div className="rounded-lg border border-[#DCE4EE] bg-[#F8FAFC] p-3.5 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#0F172A] tabular-nums">
                            Queue Position #{myActiveRequest.position}
                          </span>
                          <Badge status={myActiveRequest.status} />
                        </div>
                        <p className="text-xs text-[#475569] leading-relaxed">
                          {myActiveRequest.status === 'locked'
                            ? 'Item is fixed to you. Meet the seller in person and share your OTP after inspection.'
                            : 'Waiting in strict FIFO order. You will be notified if the seller accepts you.'}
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
                <div className="card-surface border-t-4 border-t-[#D97706] p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-[#0F172A]">
                      Seller Handover Controls
                    </h2>
                    <Badge status={listing.status} />
                  </div>

                  {listing.status === 'Available' && (
                    <div className="space-y-3">
                      {firstPending ? (
                        <div className="rounded-lg border border-[#99D5DC] bg-[#F0FDFA] p-4 space-y-3">
                          <div className="space-y-0.5">
                            <div className="text-xs font-bold text-[#0F172A]">
                              Next in Queue (#1): {firstPending.buyerName}
                            </div>
                            <div className="text-[11px] text-[#475569] tabular-nums">
                              {firstPending.buyerYear} Yr {firstPending.buyerBranch} · Verified ID:{' '}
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
                        <p className="text-xs text-[#64748B]">
                          No buyers in queue yet. When a student requests this item, you can lock #1 here.
                        </p>
                      )}
                    </div>
                  )}

                  {listing.status === 'Fixed/Locked' && lockedEntry && (
                    <div className="space-y-4">
                      <div className="rounded-lg border border-[#FCD34D] bg-[#FEF3C7] p-3.5 space-y-1 text-xs">
                        <div className="font-bold text-[#92400E]">
                          Locked to #1: {lockedEntry.buyerName} ({lockedEntry.buyerYear} Yr{' '}
                          {lockedEntry.buyerBranch})
                        </div>
                        <div className="text-[#78350F] tabular-nums">
                          Reg&apos;d ID: {lockedEntry.buyerRegId}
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
                          <KeyRound className="w-4 h-4" aria-hidden="true" />
                          {listing.otpPending
                            ? 'Resend 4-Digit Handover OTP'
                            : 'Initiate Handover / Send OTP'}
                        </Button>

                        {listing.otpPending && (
                          <form
                            onSubmit={handleVerifyOtp}
                            className="pt-3 space-y-3 border-t border-[#E2E8F0]"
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
                              helper={`Attempts used: ${listing.otpAttempts || 0} / 3. 3 wrong attempts block the buyer for 7 days and move to next buyer.`}
                            />
                            <Button type="submit" variant="primary" fullWidth loading={actionBusy}>
                              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                              Verify OTP &amp; Mark {listing.mode === 'Donate' ? 'Donated' : 'Sold'}
                            </Button>
                          </form>
                        )}
                      </div>

                      <div className="pt-3 border-t border-[#E2E8F0]">
                        <Button
                          variant="danger-outline"
                          size="sm"
                          fullWidth
                          loading={actionBusy}
                          onClick={handleNoShow}
                        >
                          <UserX className="w-3.5 h-3.5" aria-hidden="true" />
                          {nextUpAfterLocked
                            ? `Buyer No-Show / Reject, Move to Next (#2: ${nextUpAfterLocked.buyerName})`
                            : 'Buyer No-Show / Reject & Reopen Item'}
                        </Button>
                      </div>
                    </div>
                  )}

                  {(listing.status === 'Sold' || listing.status === 'Donated') && (
                    <div className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] p-3.5 text-xs font-semibold text-[#047857]">
                      Completed ({listing.status}) on {formatDateTime(listing.completedAt)}.
                    </div>
                  )}
                </div>
              )}

              <div className="card-surface border-t-4 border-t-[#0284C7] p-5 space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#0284C7]" aria-hidden="true" />
                    <h2 className="text-sm font-bold text-[#0F172A]">
                      Strict FIFO Request Queue ({queue.length})
                    </h2>
                  </div>
                </div>

                {queue.length === 0 ? (
                  <p className="text-xs text-[#64748B]">No active requests in queue.</p>
                ) : (
                  <ol className="space-y-2.5">
                    {queue.map((req) => (
                      <li
                        key={req.id}
                        className={`rounded-lg border p-3.5 text-xs flex items-start gap-3 ${
                          req.status === 'locked'
                            ? 'border-[#FCD34D] bg-[#FEF3C7]/55'
                            : 'border-[#DCE4EE] bg-[#F8FAFC]'
                        }`}
                      >
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 tabular-nums ${
                            req.status === 'locked'
                              ? 'bg-[#D97706] text-white'
                              : 'bg-[#0284C7] text-white'
                          }`}
                        >
                          #{req.position}
                        </span>
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-[#0F172A] truncate">
                              {req.buyerName}
                            </span>
                            <Badge status={req.status} />
                          </div>
                          <div className="text-[#475569] tabular-nums">
                            {req.buyerYear} Yr {req.buyerBranch}
                            {req.buyerRegId ? ` · ${req.buyerRegId}` : ''}
                          </div>
                          <div className="flex items-center gap-1 text-[11px] text-[#64748B]">
                            <Clock className="w-3 h-3" aria-hidden="true" />
                            <span>Requested {formatDateTime(req.createdAt)}</span>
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
