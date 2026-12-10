/**
 * @file Sub-sections for Faculty Case File: summary banner, urgency codes, and audit timeline.
 * @description Separated cleanly from AdminCaseFilePanel with mapped audit labels and IdText tokens.
 * @module @necxchange/frontend/ui/screens/admin/AdminCaseSections
 */

import { AlertTriangle, Clock } from 'lucide-react';
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  formatPersonName,
  mapAuditEventLabel,
} from '../../../lib/format.js';
import { Badge } from '../../components/Badge.jsx';
import { IdText } from '../../components/IdText.jsx';

/**
 * Renders Case Header summary banner with reported student, reporter Reg ID, and account standing.
 *
 * @param {object} props - Report record, reported user object, and suspension boolean.
 * @returns {JSX.Element} Case summary card.
 */
export function CaseSummaryBanner(props) {
  const { report, reportedUser, isSuspended } = props;
  const standingText = isSuspended
    ? `Suspended until ${formatDate(report.reportedUserSuspendedUntil)}`
    : 'Active standing';

  return (
    <section className="card-surface space-y-4 border-t-[3px] border-t-ink p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="text-xs font-semibold tabular-nums text-ink-soft">
            Case File {report.id.toUpperCase()} · Filed {formatDateTime(report.createdAt)}
          </div>
          <h2 className="font-display text-xl font-bold text-ink sm:text-2xl">{report.reason}</h2>
        </div>
        <span className="rounded border border-border bg-canvas px-2.5 py-1 text-xs font-medium text-ink">
          Listing: {report.listingTitle}
        </span>
      </div>

      <p className="card-stone p-3.5 text-sm leading-relaxed text-ink">{report.details}</p>

      <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
        <div className="card-stone p-3">
          <div className="text-ink-soft">Reported Student</div>
          <div className="mt-0.5 font-semibold text-ink">
            {formatPersonName(report.reportedUserName)}{' '}
            <IdText className="text-xs font-normal text-ink-soft">({report.reportedRegId})</IdText>
          </div>
          {reportedUser && (
            <div className="mt-0.5 text-xs text-ink-soft">
              {reportedUser.year} Yr {reportedUser.branch} · {reportedUser.gender} Portal
            </div>
          )}
        </div>
        <div className="card-stone p-3">
          <div className="text-ink-soft">Reporter Reg&apos;d ID</div>
          <div className="mt-0.5 font-medium text-ink">
            <IdText>{report.reporterRegId}</IdText>
          </div>
        </div>
        <div className="card-stone p-3">
          <div className="text-ink-soft">Account Standing</div>
          <div className="mt-0.5 font-medium tabular-nums text-ink">{standingText}</div>
        </div>
      </div>
    </section>
  );
}

/**
 * Renders classification urgency reason codes box cleanly.
 *
 * @param {object} props - Report object.
 * @returns {JSX.Element} Urgency reason card section.
 */
export function CaseUrgencyBox(props) {
  const { report } = props;
  const reasons = report.urgencyReasons || [];
  return (
    <section className="card-surface space-y-3 p-5">
      <div className="flex items-center gap-2">
        <AlertTriangle className="h-4 w-4 text-ink" strokeWidth={1.75} aria-hidden="true" />
        <h3 className="font-display text-lg font-semibold text-ink">Urgency Reason Codes</h3>
      </div>
      {reasons.length === 0 ? (
        <p className="text-sm text-ink-soft">
          Classified as {report.urgency} urgency by default triage rule.
        </p>
      ) : (
        <div className="space-y-2">
          {reasons.map((item, idx) => (
            <div
              key={`${item.code}-${idx}`}
              className="card-stone flex flex-wrap items-center justify-between gap-2 p-3 text-sm"
            >
              <div>
                <span className="text-xs font-semibold text-ink">
                  {mapAuditEventLabel(item.code)}
                </span>
                <p className="text-ink-soft">{item.rule}</p>
              </div>
              <Badge status={item.severity || report.urgency} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function buildSnapshotMeta(snapshot) {
  return {
    priceLabel: snapshot.mode === 'Donate' ? '₹0 Free' : formatCurrency(snapshot.price),
    buyerOk: snapshot.inspection?.buyer?.confirmedAt ? 'Confirmed' : 'Pending',
    lockedBuyer: snapshot.lockedBuyerRegId || '',
  };
}

/**
 * Renders frozen evidence snapshot captured at the exact moment a report was filed.
 *
 * @param {object} props - Optional frozen snapshot object.
 * @returns {JSX.Element} Evidence card section.
 */
export function CaseFrozenEvidenceSection(props) {
  const { snapshot } = props;
  if (!snapshot) {
    return (
      <section className="card-surface space-y-3 border-t-[3px] border-t-ink p-5">
        <h3 className="font-display text-lg font-semibold text-ink">Evidence Frozen at Filing</h3>
        <p className="text-sm text-ink-soft">No frozen snapshot captured for this report.</p>
      </section>
    );
  }
  const meta = buildSnapshotMeta(snapshot);

  return (
    <section className="card-surface space-y-3 border-t-[3px] border-t-ink p-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-lg font-semibold text-ink">Evidence Frozen at Filing</h3>
        {snapshot.capturedAt && (
          <span className="text-xs tabular-nums text-ink-soft">
            {formatDateTime(snapshot.capturedAt)}
          </span>
        )}
      </div>
      <div className="card-stone space-y-1.5 p-3 text-sm tabular-nums">
        <div className="flex justify-between gap-2">
          <span className="text-ink-soft">Listing Status</span>
          <span className="font-medium text-ink">
            {snapshot.listingStatus} ({snapshot.mode})
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-ink-soft">Price / Spot</span>
          <span className="font-medium text-ink">
            {meta.priceLabel} · {snapshot.meetUpSpot}
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-ink-soft">Seller / Locked Buyer</span>
          <span className="font-medium text-ink">
            <IdText>{snapshot.sellerRegId}</IdText> /{' '}
            {meta.lockedBuyer ? <IdText>{meta.lockedBuyer}</IdText> : 'None'}
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-ink-soft">Buyer Inspection</span>
          <span className="text-xs font-medium text-ink">{meta.buyerOk}</span>
        </div>
      </div>
    </section>
  );
}

/**
 * Renders chronological order, queue, and OTP event timeline list cleanly.
 *
 * @param {object} props - Audit events timeline list.
 * @returns {JSX.Element} Timeline card section.
 */
export function CaseTimelineBox(props) {
  const { timeline } = props;
  return (
    <section className="card-surface space-y-3 p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-ink" strokeWidth={1.75} aria-hidden="true" />
          <h3 className="font-display text-lg font-semibold text-ink">
            Order, Queue &amp; OTP Timeline
          </h3>
        </div>
        <span className="text-xs font-medium tabular-nums text-ink-soft">
          {timeline.length} events
        </span>
      </div>
      {timeline.length === 0 ? (
        <p className="text-sm text-ink-soft">No timeline events recorded for this order yet.</p>
      ) : (
        <ol className="space-y-2.5">
          {timeline.map((ev) => (
            <li
              key={ev.id}
              className="card-stone flex items-start justify-between gap-3 p-3 text-sm"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="text-xs font-semibold text-ink">
                  {mapAuditEventLabel(ev.eventType)}
                </div>
                <p className="text-ink-soft">{ev.note}</p>
              </div>
              <span className="whitespace-nowrap text-xs tabular-nums text-ink-soft">
                {formatDateTime(ev.createdAt)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
