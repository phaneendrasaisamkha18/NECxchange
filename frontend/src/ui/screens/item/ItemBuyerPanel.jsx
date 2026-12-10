/**
 * @file Buyer request form, active queue status, and FIFO queue list for ItemDetailScreen.
 * @description Uses clean helper components under 60 lines each and >=44px tap targets.
 * @module @necxchange/frontend/ui/screens/item/ItemBuyerPanel
 */

import { Clock, ShieldCheck, Users } from 'lucide-react';
import { REG_ID_REQUIRED_LENGTH } from '../../../lib/constants.js';
import {
  formatDateTime,
  maskIdentityCode,
  normalizeHallTicket,
  normalizeRegId,
} from '../../../lib/format.js';
import { Badge } from '../../components/Badge.jsx';
import { Button } from '../../components/Button.jsx';
import { TextInput } from '../../components/FormField.jsx';
import { InspectionChecklistBox } from '../../components/InspectionChecklistBox.jsx';

/**
 * Renders buyer request status box with inspection checklist and request cancellation button.
 * @param {object} props - Active request, listing, busy flag, inspection/cancel handlers.
 * @returns {JSX.Element} Active buyer status block.
 */
function BuyerActiveRequestBox(props) {
  const {
    myActiveRequest,
    listing,
    isLockedBuyer,
    actionBusy,
    onSubmitInspection,
    onCancelRequest,
  } = props;
  const copy =
    myActiveRequest.status === 'locked'
      ? 'Item has Seller Lock to you. Complete the inspection checklist on campus and share your 4-digit OTP after verification.'
      : 'Waiting in strict FIFO order. You will advance automatically if #1 is rejected, misses handover, or exceeds the 48-hour lock timeout.';

  return (
    <div className="space-y-3">
      <div className="card-stone space-y-1.5 p-3.5">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs font-medium tabular-nums text-ink">
            QUEUE RANK #{myActiveRequest.position}
          </span>
          <Badge status={myActiveRequest.status} />
        </div>
        <p className="text-sm leading-relaxed text-slate">{copy}</p>
      </div>
      {isLockedBuyer && listing.status === 'Fixed/Locked' && (
        <InspectionChecklistBox
          inspection={listing.inspection}
          partyRole="buyer"
          mode="interactive"
          busy={actionBusy}
          onSubmit={onSubmitInspection}
        />
      )}
      <Button
        variant="secondary"
        size="sm"
        fullWidth
        loading={actionBusy}
        onClick={() => onCancelRequest(myActiveRequest.id)}
      >
        Cancel My Request (Free Slot)
      </Button>
    </div>
  );
}

/**
 * Resolves verification label, placeholder, and helper copy cleanly outside JSX.
 * @param {object | null} user - Signed-in student record.
 * @returns {object} Field text copy and length rule.
 */
function buildVerificationMeta(user) {
  const safeUser = user || {};
  const isFirstYr = safeUser.year === '1st';
  if (isFirstYr) {
    return {
      isFirstYr: true,
      label: `Confirm Registration ID (${REG_ID_REQUIRED_LENGTH} characters)`,
      placeholder: safeUser.regId || '',
      helper: '1st-year buyers verify with Registration ID only. Max 2 active requests allowed.',
    };
  }
  const suffix = safeUser.hallTicketNo ? ` or ${safeUser.hallTicketNo}` : '';
  return {
    isFirstYr: false,
    label: `Registration ID (${REG_ID_REQUIRED_LENGTH} chars) or Hall Ticket No.`,
    placeholder: `${safeUser.regId || ''}${suffix}`,
    helper: 'Verify with your Registration ID or Hall Ticket No. Max 2 active requests allowed.',
  };
}

/**
 * Renders buyer FIFO queue join form validating Reg ID or Hall Ticket for seniors.
 * @param {object} props - Signed-in user, verification id state, busy flag, and request submit callback.
 * @returns {JSX.Element} Request item form.
 */
function BuyerJoinQueueForm(props) {
  const { user, verificationId, actionBusy, onVerificationChange, onRequestItem } = props;
  const meta = buildVerificationMeta(user);
  const handleText = (val) =>
    onVerificationChange(meta.isFirstYr ? normalizeRegId(val) : normalizeHallTicket(val));

  return (
    <form onSubmit={onRequestItem} className="space-y-3">
      <TextInput
        id="buyer-verification-id"
        label={meta.label}
        required
        maxLength={meta.isFirstYr ? REG_ID_REQUIRED_LENGTH : undefined}
        className="font-mono tracking-wide"
        placeholder={meta.placeholder}
        value={verificationId}
        onChange={(event) => handleText(event.target.value)}
        helper={meta.helper}
      />
      <Button type="submit" variant="primary" fullWidth loading={actionBusy}>
        Request Item (Join FIFO Queue)
      </Button>
    </form>
  );
}

/**
 * Renders buyer completed handover summary when access is granted.
 * @param {object} props - Listing record with inspection data.
 * @returns {JSX.Element} Completed handover card.
 */
function BuyerCompletedBox(props) {
  const { listing } = props;
  return (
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
  );
}

/**
 * Renders Buyer Request & Queue status sidebar card cleanly.
 * @param {object} props - Listing, buyer state, input handlers, and action callbacks.
 * @returns {JSX.Element} Buyer queue card.
 */
export function BuyerRequestCard(props) {
  const { listing, user, myActiveRequest, isLockedBuyer, hasPrivateAccess } = props;
  const isDone = (listing.status === 'Sold' || listing.status === 'Donated') && hasPrivateAccess;

  let body = (
    <p className="text-sm text-slate">
      This listing is currently <strong>{listing.status}</strong> and is not accepting new requests.
    </p>
  );
  if (myActiveRequest) {
    body = (
      <BuyerActiveRequestBox
        myActiveRequest={myActiveRequest}
        listing={listing}
        isLockedBuyer={isLockedBuyer}
        actionBusy={props.actionBusy}
        onSubmitInspection={props.onSubmitInspection}
        onCancelRequest={props.onCancelRequest}
      />
    );
  } else if (listing.status === 'Available') {
    body = (
      <BuyerJoinQueueForm
        user={user}
        verificationId={props.verificationId}
        actionBusy={props.actionBusy}
        onVerificationChange={props.onVerificationChange}
        onRequestItem={props.onRequestItem}
      />
    );
  } else if (isDone) {
    body = <BuyerCompletedBox listing={listing} />;
  }

  return (
    <div className="card-surface space-y-4 border-t-[3px] border-t-navy p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-serif text-lg font-semibold text-ink">Request &amp; Queue Status</h2>
        <span className="inline-flex items-center gap-1 rounded border border-teal/30 bg-paper px-2 py-0.5 font-mono text-xs text-teal">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          4-Digit OTP Handover
        </span>
      </div>
      {body}
    </div>
  );
}

/**
 * Renders ordered FIFO request queue entries with #1 lock highlight.
 * @param {object} props - Ordered FIFO queue list.
 * @returns {JSX.Element} FIFO queue card container.
 */
export function FifoQueueCard(props) {
  const { queue } = props;
  return (
    <div className="card-surface space-y-3.5 border-t-[3px] border-t-navy p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-navy" strokeWidth={1.75} aria-hidden="true" />
          <h2 className="font-serif text-lg font-semibold text-ink">
            Strict FIFO Request Queue ({queue.length})
          </h2>
        </div>
        <span className="font-mono text-xs font-medium uppercase text-slate">#1 SELLER LOCK</span>
      </div>

      <div className="card-stone px-3 py-2 font-mono text-xs text-slate">
        No-show fallback &amp; 48h timeout: #2 promotes automatically without penalty.
      </div>

      {queue.length === 0 ? (
        <p className="text-sm text-slate">No active requests in queue.</p>
      ) : (
        <ol className="space-y-2.5">
          {queue.map((req) => {
            const locked = req.status === 'locked';
            return (
              <li
                key={req.id}
                className={`flex items-start gap-3 rounded-lg border p-3.5 text-sm ${
                  locked ? 'border-amber bg-amber-tint' : 'border-hairline bg-paper'
                }`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded font-mono text-xs font-medium tabular-nums ${
                    locked ? 'bg-amber text-white' : 'border border-hairline bg-white text-ink'
                  }`}
                >
                  #{req.position}
                </span>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-semibold text-ink">{req.buyerName}</span>
                    <Badge status={req.status} />
                  </div>
                  <div className="font-mono text-xs tabular-nums text-slate">
                    {req.buyerYear} Yr {req.buyerBranch}
                    {req.buyerRegId ? ` · ${maskIdentityCode(req.buyerRegId)}` : ''}
                  </div>
                  <div className="flex items-center gap-1 font-mono text-xs text-slate-muted">
                    <Clock className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>{formatDateTime(req.createdAt)}</span>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
