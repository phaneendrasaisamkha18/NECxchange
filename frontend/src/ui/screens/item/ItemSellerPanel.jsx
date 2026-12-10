/**
 * @file Seller handover controls (Accept #1, dual inspection, 4-digit OTP entry, and no-show fallback).
 * @description Strictly disables OTP submission until both seller and buyer confirm the 3-point checklist.
 * @module @necxchange/frontend/ui/screens/item/ItemSellerPanel
 */

import { AlertTriangle, CheckCircle2, KeyRound, ShieldCheck, UserX } from 'lucide-react';
import { MAX_OTP_ATTEMPTS, OTP_DIGIT_COUNT } from '../../../lib/constants.js';
import { formatDateTime } from '../../../lib/format.js';
import { Badge } from '../../components/Badge.jsx';
import { Button } from '../../components/Button.jsx';
import { TextInput } from '../../components/FormField.jsx';
import { InspectionChecklistBox } from '../../components/InspectionChecklistBox.jsx';

/**
 * Renders Seller accept-#1 / reject-#1 actions when listing is Available.
 * @param {object} props - First pending buyer, busy flag, accept/reject handlers.
 * @returns {JSX.Element} Seller pending queue box.
 */
function SellerAvailableQueueBox(props) {
  const { firstPending, actionBusy, onAccept, onNoShow } = props;
  if (!firstPending) {
    return (
      <p className="text-sm text-slate">
        No buyers in queue yet. When a student requests this item, you can lock #1 here.
      </p>
    );
  }
  return (
    <div className="space-y-3 rounded-lg border border-rule-strong bg-paper p-4">
      <div className="space-y-0.5">
        <div className="text-sm font-bold text-ink">
          Next in Queue (#1): {firstPending.buyerName}
        </div>
        <div className="font-mono text-xs tabular-nums text-slate">
          {firstPending.buyerYear} Yr {firstPending.buyerBranch} · ID:{' '}
          {firstPending.verificationIdUsed}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="primary"
          size="sm"
          loading={actionBusy}
          onClick={() => onAccept(firstPending.id)}
        >
          Accept #1 &amp; Lock Item
        </Button>
        <Button variant="secondary" size="sm" loading={actionBusy} onClick={onNoShow}>
          Reject #1
        </Button>
      </div>
    </div>
  );
}

/**
 * Renders Seller OTP verification form gated behind dual inspection confirmation.
 * @param {object} props - Listing record, dual inspection flag, OTP value, busy flag, callbacks.
 * @returns {JSX.Element} Seller OTP verification form.
 */
function SellerOtpVerifyForm(props) {
  const { listing, bothInspected, otpInput, actionBusy, onOtpChange, onVerifyOtp } = props;
  return (
    <form onSubmit={onVerifyOtp} className="space-y-3 border-t border-hairline pt-3">
      {!bothInspected && (
        <div className="rounded-lg border border-amber bg-amber-tint p-2.5 text-xs font-medium text-amber">
          Both Seller and Buyer must confirm the 3-point inspection checklist above before OTP
          verification is enabled.
        </div>
      )}
      <TextInput
        id="seller-otp-input"
        label="Enter Buyer's 4-Digit OTP"
        inputMode="numeric"
        maxLength={OTP_DIGIT_COUNT}
        disabled={!bothInspected}
        placeholder="----"
        className="text-center font-mono text-lg font-medium tabular-nums tracking-[0.35em]"
        value={otpInput}
        onChange={(event) =>
          onOtpChange(event.target.value.replace(/\D/g, '').slice(0, OTP_DIGIT_COUNT))
        }
      />
      <div className="flex items-start gap-2 rounded-lg border border-amber bg-amber-tint p-2.5 text-xs text-amber">
        <AlertTriangle
          className="mt-0.5 h-3.5 w-3.5 shrink-0"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <span className="font-mono">
          Attempts used: {listing.otpAttempts || 0} / {MAX_OTP_ATTEMPTS}. {MAX_OTP_ATTEMPTS} wrong
          attempts trigger a 7-day request block + Admin flag and auto-fallback to #2.
        </span>
      </div>
      <Button
        type="submit"
        variant="primary"
        fullWidth
        disabled={!bothInspected}
        loading={actionBusy}
      >
        <CheckCircle2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        Verify OTP &amp; Mark {listing.mode === 'Donate' ? 'Donated' : 'Sold'}
      </Button>
    </form>
  );
}

function LockedBuyerIdentityBanner({ lockedEntry }) {
  return (
    <div className="space-y-1 rounded-lg border border-amber bg-amber-tint p-3.5 text-sm">
      <div className="font-bold text-amber">
        Seller Lock on #1: {lockedEntry.buyerName} ({lockedEntry.buyerYear} Yr{' '}
        {lockedEntry.buyerBranch})
      </div>
      <div className="font-mono text-xs tabular-nums text-amber">
        REG: {lockedEntry.buyerRegId}
        {lockedEntry.buyerHallTicket ? ` · HT: ${lockedEntry.buyerHallTicket}` : ''}
      </div>
    </div>
  );
}

/**
 * Renders Seller locked meetup checklist, OTP trigger/verification, and No-Show fallback controls.
 * @param {object} props - Locked entry, next buyer, inspection, OTP props, and action callbacks.
 * @returns {JSX.Element} Locked handover controls container.
 */
function SellerLockedMeetupBox(props) {
  const { listing, lockedEntry, nextUpAfterLocked, bothInspected, actionBusy } = props;
  const fallbackLabel = nextUpAfterLocked
    ? `Buyer No-Show Fallback · Move to #2 (${nextUpAfterLocked.buyerName})`
    : 'Buyer No-Show / Reject & Reopen Item';
  return (
    <div className="space-y-4">
      <LockedBuyerIdentityBanner lockedEntry={lockedEntry} />
      <InspectionChecklistBox
        inspection={listing.inspection}
        partyRole="seller"
        mode="interactive"
        busy={actionBusy}
        onSubmit={props.onSubmitInspection}
      />
      <div className="space-y-3">
        <Button
          variant={listing.otpPending ? 'secondary' : 'primary'}
          fullWidth
          loading={actionBusy}
          onClick={props.onSendOtp}
        >
          <KeyRound className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          {listing.otpPending
            ? 'Resend 4-Digit Handover OTP (10m Timer)'
            : 'Initiate Handover / Send 4-Digit OTP'}
        </Button>
        {listing.otpPending && (
          <SellerOtpVerifyForm
            listing={listing}
            bothInspected={bothInspected}
            otpInput={props.otpInput}
            actionBusy={actionBusy}
            onOtpChange={props.onOtpChange}
            onVerifyOtp={props.onVerifyOtp}
          />
        )}
      </div>
      <div className="border-t border-hairline pt-3">
        <Button
          variant="danger-outline"
          size="sm"
          fullWidth
          loading={actionBusy}
          onClick={props.onNoShow}
        >
          <UserX className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          {fallbackLabel}
        </Button>
      </div>
    </div>
  );
}

/**
 * Renders Seller handover controls across Available, Fixed/Locked, and Completed states.
 * @param {object} props - Listing record, queue entries, OTP input, inspection flags, and callbacks.
 * @returns {JSX.Element} Seller controls sidebar card.
 */
export function SellerHandoverCard(props) {
  const { listing, firstPending, lockedEntry } = props;
  const isCompleted = listing.status === 'Sold' || listing.status === 'Donated';

  return (
    <div className="card-surface space-y-4 border-t-[3px] border-t-navy p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-serif text-lg font-semibold text-ink">Seller Handover Controls</h2>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded border border-teal/30 bg-paper px-2 py-0.5 font-mono text-xs text-teal">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            4-Digit OTP Protected
          </span>
          <Badge status={listing.status} />
        </div>
      </div>

      {listing.status === 'Available' && (
        <SellerAvailableQueueBox
          firstPending={firstPending}
          actionBusy={props.actionBusy}
          onAccept={props.onAcceptFirst}
          onNoShow={props.onNoShow}
        />
      )}

      {listing.status === 'Fixed/Locked' && lockedEntry && <SellerLockedMeetupBox {...props} />}

      {isCompleted && (
        <div className="space-y-3">
          <div className="space-y-1.5 rounded-lg border border-emerald bg-emerald-tint p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-medium uppercase tracking-wider text-emerald">
                Handover Summary · Verified OTP
              </span>
              <Badge status={listing.status} />
            </div>
            <div className="font-mono text-xs tabular-nums text-ink">
              Completed {formatDateTime(listing.completedAt)}
            </div>
          </div>
          <InspectionChecklistBox inspection={listing.inspection} mode="summary" />
        </div>
      )}
    </div>
  );
}
