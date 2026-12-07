/**
 * @file Admin overview metrics, priority reports queue, enforcement audit table, and OTP flags tabs.
 * @description Uses Map lookups for audit event styles and enforces <=60 lines per component.
 * @module @necxchange/frontend/ui/screens/admin/AdminOverviewAndFlagsTabs
 */

import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  FileCheck2,
  KeyRound,
  Scale,
  ShieldAlert,
} from 'lucide-react';
import { ADMIN_RECENT_REPORT_LIMIT } from '../../../lib/constants.js';
import { formatCurrency, formatDate, formatDateTime } from '../../../lib/format.js';
import { Badge } from '../../components/Badge.jsx';
import { Button } from '../../components/Button.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';

/**
 * Classifies an audit event badge CSS string cleanly using substring checks.
 * @param {string} eventType - Audit event code string.
 * @returns {string} Tailwind badge styling class string.
 */
function resolveAuditToneClass(eventType) {
  if (eventType.includes('SUSPENDED') || eventType.includes('NEED_HELP') || eventType.includes('STRIKE')) {
    return 'border-crimson bg-crimson-tint text-crimson';
  }
  if (eventType.includes('TIMEOUT') || eventType.includes('REPORT_FILED')) {
    return 'border-amber bg-amber-tint text-amber';
  }
  if (eventType.includes('RESOLVED') || eventType.includes('COMPLETED')) {
    return 'border-emerald bg-emerald-tint text-emerald';
  }
  return 'border-hairline bg-paper text-navy';
}

/**
 * Renders top-level governance KPI cards (Open Reports, High Urgency, Suspensions, Verified Handovers).
 * @param {object} props - Aggregated stats object, report counts, and active suspension count.
 * @returns {JSX.Element} 4-column metrics grid.
 */
function AdminKpiGrid(props) {
  const { stats, reportsTotal, openCount, activeSuspensionsCount } = props;
  const savedAmount = stats.estimatedMoneySaved ?? stats.moneySaved ?? 0;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div className="card-surface space-y-2 border-t-[3px] border-t-navy p-4">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-slate">Open Reports</span>
          <ShieldAlert className="h-4 w-4 text-navy" strokeWidth={1.75} aria-hidden="true" />
        </div>
        <div className="font-mono text-2xl font-medium tabular-nums text-ink">{openCount}</div>
        <div className="font-mono text-xs tabular-nums text-slate">{reportsTotal} total logged</div>
      </div>

      <div className="card-surface space-y-2 border-t-[3px] border-t-crimson p-4">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-crimson">High Urgency</span>
          <AlertTriangle className="h-4 w-4 text-crimson" strokeWidth={1.75} aria-hidden="true" />
        </div>
        <div className="font-mono text-2xl font-medium tabular-nums text-crimson">{stats.highUrgencyOpenCount}</div>
        <div className="text-sm text-slate-muted">Immediate anti-ragging triage</div>
      </div>

      <div className="card-surface space-y-2 border-t-[3px] border-t-navy p-4">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-slate">Active Suspensions</span>
          <Ban className="h-4 w-4 text-navy" strokeWidth={1.75} aria-hidden="true" />
        </div>
        <div className="font-mono text-2xl font-medium tabular-nums text-ink">{activeSuspensionsCount}</div>
        <div className="font-mono text-xs tabular-nums text-slate">
          2-month ban · {stats.wrongOtpFlagsCount} OTP flags
        </div>
      </div>

      <div className="card-surface space-y-2 border-t-[3px] border-t-emerald p-4">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-emerald">Verified Handovers</span>
          <FileCheck2 className="h-4 w-4 text-emerald" strokeWidth={1.75} aria-hidden="true" />
        </div>
        <div className="font-mono text-2xl font-medium tabular-nums text-emerald">{stats.totalReused}</div>
        <div className="font-mono text-xs tabular-nums text-slate">
          {stats.itemsSold} sold · {stats.itemsDonated} donated ({formatCurrency(savedAmount)} saved)
        </div>
      </div>
    </div>
  );
}

/**
 * Renders top priority open safety reports queue card with case-file drilldown buttons.
 * @param {object} props - Open reports list, total report count, and navigation callbacks.
 * @returns {JSX.Element} Priority reports panel.
 */
function AdminPriorityQueue(props) {
  const { openReports, reportsTotal, onViewAll, onOpenCase } = props;
  return (
    <div className="card-surface space-y-3.5 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-crimson" strokeWidth={1.75} aria-hidden="true" />
          <h2 className="font-serif text-lg font-semibold text-ink">Priority Reports Queue</h2>
        </div>
        <Button variant="secondary" size="sm" onClick={onViewAll}>
          Review All Reports ({reportsTotal})
        </Button>
      </div>

      {openReports.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="No open safety reports"
          description="All reported incidents have been reviewed and resolved."
        />
      ) : (
        <div className="space-y-2.5">
          {openReports.slice(0, ADMIN_RECENT_REPORT_LIMIT).map((rep) => (
            <div
              key={rep.id}
              className={`rounded-lg border border-l-[3px] border-hairline ${
                rep.urgency === 'High' ? 'border-l-crimson' : 'border-l-amber'
              } flex flex-wrap items-center justify-between gap-3 bg-paper p-3.5`}
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge status={rep.urgency} />
                  <span className="text-sm font-semibold text-ink">
                    {rep.reportedUserName} <span className="font-mono text-xs text-slate">({rep.reportedRegId})</span>
                  </span>
                </div>
                <p className="text-sm text-slate">{rep.reason}</p>
              </div>
              <Button variant="secondary" size="sm" onClick={() => onOpenCase(rep.id)}>
                Open Case File
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Renders chronological Governance & Enforcement Audit Log table.
 * @param {object} props - Audit events list.
 * @returns {JSX.Element} Audit log section table.
 */
function AdminAuditTable(props) {
  const { auditEvents } = props;
  return (
    <section className="card-surface overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Scale className="h-4 w-4 text-navy" strokeWidth={1.75} aria-hidden="true" />
          <h2 className="font-serif text-lg font-semibold text-ink">Governance &amp; Enforcement Audit Log</h2>
        </div>
        <span className="font-mono text-xs font-medium tabular-nums text-slate">
          {auditEvents.length} RECORDED EVENTS
        </span>
      </div>

      {auditEvents.length === 0 ? (
        <div className="p-6 text-center text-sm text-slate">No disciplinary or system audit events logged yet.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b-2 border-rule-strong bg-paper font-mono text-xs uppercase tracking-wider text-ink-2">
                <th className="px-4 py-2.5 font-medium">Timestamp</th>
                <th className="px-4 py-2.5 font-medium">Event</th>
                <th className="px-4 py-2.5 font-medium">Actor / Target</th>
                <th className="px-4 py-2.5 font-medium">Context</th>
                <th className="px-4 py-2.5 font-medium">Audit / Faculty Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {auditEvents.map((ev) => (
                <tr key={ev.id} className="hover:bg-vellum">
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs tabular-nums text-slate">
                    {formatDateTime(ev.createdAt)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <span className={`inline-flex rounded border px-2 py-0.5 font-mono text-xs font-medium uppercase ${resolveAuditToneClass(ev.eventType)}`}>
                      {ev.eventType}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs tabular-nums text-ink">
                    {ev.actorRegId || '-'} {ev.targetRegId ? `-> ${ev.targetRegId}` : ''}
                  </td>
                  <td className="max-w-[200px] truncate px-4 py-3 text-slate">{ev.listingTitle || '-'}</td>
                  <td className="max-w-sm px-4 py-3 text-ink">{ev.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

/**
 * Renders the Governance Overview & Audit Log tab cleanly.
 * @param {object} props - Stats, reports lists, suspensions count, auditEvents, and navigation callbacks.
 * @returns {JSX.Element} Admin overview tab panel.
 */
export function AdminOverviewTab(props) {
  return (
    <div className="space-y-6">
      <AdminKpiGrid
        stats={props.stats}
        reportsTotal={props.reportsTotal}
        openCount={props.openReports.length}
        activeSuspensionsCount={props.activeSuspensionsCount}
      />
      <AdminPriorityQueue
        openReports={props.openReports}
        reportsTotal={props.reportsTotal}
        onViewAll={props.onViewAllReports}
        onOpenCase={props.onOpenCase}
      />
      <AdminAuditTable auditEvents={props.auditEvents} />
    </div>
  );
}

/**
 * Renders Wrong-OTP Handover Flags tab displaying 7-day blocked buyers.
 * @param {object} props - Wrong-OTP flags list.
 * @returns {JSX.Element} Flags panel.
 */
export function AdminFlagsTab(props) {
  const { flags } = props;
  if (flags.length === 0) {
    return (
      <EmptyState
        icon={KeyRound}
        title="No wrong-OTP flags"
        description="Buyers who enter 3 wrong OTPs during handover are flagged here with a 7-day request block."
      />
    );
  }
  return (
    <div className="space-y-3">
      {flags.map((flag) => (
        <div key={flag.id} className="card-surface flex flex-wrap items-center justify-between gap-3 border-l-[3px] border-l-amber p-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Badge status="Medium" label="3 WRONG OTPS" />
              <span className="text-sm font-semibold tabular-nums text-ink">
                {flag.buyerName} <span className="font-mono text-xs text-slate">({flag.buyerRegId})</span>
              </span>
            </div>
            <p className="text-sm tabular-nums text-slate">
              Listing: <strong>{flag.listingTitle}</strong> · Flagged{' '}
              <span className="font-mono text-xs">{formatDateTime(flag.flaggedAt)}</span>
            </p>
          </div>
          <div className="rounded border border-amber bg-amber-tint px-3 py-1 font-mono text-xs font-medium tabular-nums text-amber">
            BLOCKED UNTIL {formatDate(flag.blockedUntil)}
          </div>
        </div>
      ))}
    </div>
  );
}
