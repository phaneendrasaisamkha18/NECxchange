/**
 * @file Sub-sections for Faculty Case File: summary banner, urgency codes, and audit timeline.
 * @description Separated cleanly from AdminCaseFilePanel to satisfy max-lines thresholds.
 * @module @necxchange/frontend/ui/screens/admin/AdminCaseSections
 */

import { AlertTriangle, Clock } from 'lucide-react';
import { formatDate, formatDateTime } from '../../../lib/format.js';
import { Badge } from '../../components/Badge.jsx';

/**
 * Renders Case Header summary banner with reported student, reporter Reg ID, and account standing.
 * @param {object} props - Report record, reported user object, and suspension boolean.
 * @returns {JSX.Element} Case summary card.
 */
export function CaseSummaryBanner(props) {
  const { report, reportedUser, isSuspended } = props;
  const standingText = isSuspended
    ? `SUSPENDED UNTIL ${formatDate(report.reportedUserSuspendedUntil)}`
    : 'ACTIVE STANDING';

  return (
    <section className="card-surface space-y-4 border-t-[3px] border-t-navy p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="font-mono text-xs font-medium tabular-nums text-slate">
            CASE FILE {report.id.toUpperCase()} · FILED {formatDateTime(report.createdAt)}
          </div>
          <h2 className="font-serif text-xl font-semibold text-ink sm:text-2xl">{report.reason}</h2>
        </div>
        <span className="rounded border border-hairline bg-paper px-2.5 py-1 font-mono text-xs font-medium text-ink">
          Listing: {report.listingTitle}
        </span>
      </div>

      <p className="card-stone p-3.5 text-sm leading-relaxed text-ink">{report.details}</p>

      <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
        <div className="card-stone p-3">
          <div className="text-slate">Reported Student</div>
          <div className="mt-0.5 font-semibold tabular-nums text-ink">
            {report.reportedUserName} <span className="font-mono">({report.reportedRegId})</span>
          </div>
          {reportedUser && (
            <div className="mt-0.5 font-mono text-xs text-slate">
              {reportedUser.year} Yr {reportedUser.branch} · {reportedUser.gender} Portal
            </div>
          )}
        </div>
        <div className="card-stone p-3">
          <div className="text-slate">Reporter Reg&apos;d ID</div>
          <div className="mt-0.5 font-mono font-medium tabular-nums text-ink">
            {report.reporterRegId}
          </div>
        </div>
        <div className="card-stone p-3">
          <div className="text-slate">Account Standing</div>
          <div className="mt-0.5 font-mono font-medium tabular-nums text-ink">{standingText}</div>
        </div>
      </div>
    </section>
  );
}

/**
 * Renders classification urgency reason codes box cleanly.
 * @param {object} props - Report object.
 * @returns {JSX.Element} Urgency reason card section.
 */
export function CaseUrgencyBox(props) {
  const { report } = props;
  const reasons = report.urgencyReasons || [];
  return (
    <section className="card-surface space-y-3 p-5">
      <div className="flex items-center gap-2">
        <AlertTriangle className="h-4 w-4 text-navy" strokeWidth={1.75} aria-hidden="true" />
        <h3 className="font-serif text-lg font-semibold text-ink">Urgency Reason Codes</h3>
      </div>
      {reasons.length === 0 ? (
        <p className="text-sm text-slate">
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
                <span className="font-mono text-xs font-medium text-navy">{item.code}</span>
                <p className="text-slate">{item.rule}</p>
              </div>
              <Badge status={item.severity || report.urgency} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/**
 * Renders chronological order, queue, and OTP event timeline list cleanly.
 * @param {object} props - Audit events timeline list.
 * @returns {JSX.Element} Timeline card section.
 */
export function CaseTimelineBox(props) {
  const { timeline } = props;
  return (
    <section className="card-surface space-y-3 p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-navy" strokeWidth={1.75} aria-hidden="true" />
          <h3 className="font-serif text-lg font-semibold text-ink">
            Order, Queue &amp; OTP Timeline
          </h3>
        </div>
        <span className="font-mono text-xs font-medium text-slate">{timeline.length} EVENTS</span>
      </div>
      {timeline.length === 0 ? (
        <p className="text-sm text-slate">No timeline events recorded for this order yet.</p>
      ) : (
        <ol className="space-y-2.5">
          {timeline.map((ev) => (
            <li
              key={ev.id}
              className="card-stone flex items-start justify-between gap-3 p-3 text-sm"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="font-mono text-xs font-medium uppercase text-navy">
                  {ev.eventType}
                </div>
                <p className="text-ink">{ev.note}</p>
              </div>
              <span className="whitespace-nowrap font-mono text-xs tabular-nums text-slate">
                {formatDateTime(ev.createdAt)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
