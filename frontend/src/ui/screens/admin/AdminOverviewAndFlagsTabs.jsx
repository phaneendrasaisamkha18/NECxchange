/**
 * @file Admin overview metrics, priority reports queue, and human-friendly enforcement audit log table.
 * @description Uses icon-free StatCard KPIs, mapped audit labels, and IdText for student registration IDs.
 * @module @necxchange/frontend/ui/screens/admin/AdminOverviewAndFlagsTabs
 */

import { CheckCircle2, Scale, ShieldAlert } from 'lucide-react';
import { ADMIN_RECENT_REPORT_LIMIT } from '../../../lib/constants.js';
import {
  formatCurrency,
  formatDateTime,
  formatPersonName,
  mapAuditEventLabel,
} from '../../../lib/format.js';
import { Badge } from '../../components/Badge.jsx';
import { Button } from '../../components/Button.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { IdText } from '../../components/IdText.jsx';
import { StatCard } from '../../components/StatCard.jsx';

function resolveAuditTone(eventType) {
  if (
    eventType.includes('SUSPENDED') ||
    eventType.includes('NEED_HELP') ||
    eventType.includes('STRIKE')
  ) {
    return 'crimson';
  }
  if (eventType.includes('TIMEOUT') || eventType.includes('REPORT_FILED')) {
    return 'amber';
  }
  if (eventType.includes('RESOLVED') || eventType.includes('COMPLETED')) {
    return 'emerald';
  }
  return 'neutral';
}

function AdminKpiGrid(props) {
  const { stats, reportsTotal, openCount, activeSuspensionsCount } = props;
  const savedAmount = stats.estimatedMoneySaved ?? stats.moneySaved ?? 0;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <StatCard label="Open Reports" value={openCount} helper={`${reportsTotal} total logged`} />
      <StatCard
        label="High Urgency"
        value={stats.highUrgencyOpenCount}
        helper="Immediate anti-ragging triage"
        tone="crimson"
      />
      <StatCard
        label="Active Suspensions"
        value={activeSuspensionsCount}
        helper={`2-month ban · ${stats.wrongOtpFlagsCount} OTP flags`}
      />
      <StatCard
        label="Verified Handovers"
        value={stats.totalReused}
        helper={`${stats.itemsSold} sold · ${stats.itemsDonated} donated (${formatCurrency(savedAmount)} saved)`}
        tone="emerald"
      />
    </div>
  );
}

function AdminPriorityQueue(props) {
  const { openReports, reportsTotal, onViewAll, onOpenCase } = props;
  return (
    <div className="card-surface space-y-3.5 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-crimson" strokeWidth={1.75} aria-hidden="true" />
          <h2 className="font-display text-lg font-semibold text-ink">Priority Reports Queue</h2>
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
              className={`rounded-lg border border-l-[3px] border-border ${
                rep.urgency === 'High' ? 'border-l-crimson' : 'border-l-amber'
              } flex flex-wrap items-center justify-between gap-3 bg-canvas p-3.5`}
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge status={rep.urgency} />
                  <span className="text-sm font-semibold text-ink">
                    {formatPersonName(rep.reportedUserName)}{' '}
                    <IdText className="text-xs font-normal text-ink-soft">
                      ({rep.reportedRegId})
                    </IdText>
                  </span>
                </div>
                <p className="text-sm text-ink-soft">{rep.reason}</p>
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

function AuditRowsBody({ auditEvents }) {
  return (
    <tbody className="divide-y divide-border">
      {auditEvents.map((ev) => (
        <tr key={ev.id} className="hover:bg-canvas">
          <td className="whitespace-nowrap px-4 py-3 text-xs tabular-nums text-ink-soft">
            {formatDateTime(ev.createdAt)}
          </td>
          <td className="whitespace-nowrap px-4 py-3">
            <Badge tone={resolveAuditTone(ev.eventType)}>{mapAuditEventLabel(ev.eventType)}</Badge>
          </td>
          <td className="whitespace-nowrap px-4 py-3 text-xs tabular-nums text-ink">
            {ev.actorRegId ? <IdText>{ev.actorRegId}</IdText> : '-'}
            {ev.targetRegId && (
              <>
                {' → '}
                <IdText>{ev.targetRegId}</IdText>
              </>
            )}
          </td>
          <td className="max-w-[200px] truncate px-4 py-3 text-ink-soft">
            {ev.listingTitle || '-'}
          </td>
          <td className="max-w-sm px-4 py-3 text-ink">{ev.note}</td>
        </tr>
      ))}
    </tbody>
  );
}

function AdminAuditTable(props) {
  const { auditEvents } = props;
  return (
    <section className="card-surface overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Scale className="h-4 w-4 text-ink" strokeWidth={1.75} aria-hidden="true" />
          <h2 className="font-display text-lg font-semibold text-ink">
            Enforcement &amp; Audit Log
          </h2>
        </div>
        <span className="text-xs font-medium tabular-nums text-ink-soft">
          {auditEvents.length} recorded events
        </span>
      </div>
      {auditEvents.length === 0 ? (
        <div className="p-6 text-center text-sm text-ink-soft">
          No disciplinary or system audit events logged yet.
        </div>
      ) : (
        <div
          className="overflow-x-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-text"
          tabIndex={0}
          role="region"
          aria-label="Scrollable audit log table"
        >
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b-2 border-rule-strong bg-canvas text-xs font-semibold text-ink-soft">
                <th className="px-4 py-2.5">Timestamp</th>
                <th className="px-4 py-2.5">Event</th>
                <th className="px-4 py-2.5">Actor / Target</th>
                <th className="px-4 py-2.5">Context</th>
                <th className="px-4 py-2.5">Audit / Faculty Note</th>
              </tr>
            </thead>
            <AuditRowsBody auditEvents={auditEvents} />
          </table>
        </div>
      )}
    </section>
  );
}

/**
 * Renders the Governance Overview & Audit Log tab cleanly.
 *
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
