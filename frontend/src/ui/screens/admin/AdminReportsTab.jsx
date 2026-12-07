/**
 * @file Admin Safety Reports list and filter controls tab.
 * @description Renders filtered incident reports with urgency styling, case links, and faculty action buttons.
 * @module @necxchange/frontend/ui/screens/admin/AdminReportsTab
 */

import { Ban, CheckCircle2, FolderOpen, ShieldAlert } from 'lucide-react';
import { formatDate, formatDateTime } from '../../../lib/format.js';
import { Badge } from '../../components/Badge.jsx';
import { Button } from '../../components/Button.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';

/**
 * Applies safety report status/urgency filter option cleanly.
 * @param {Array<object>} reports - Full safety reports array.
 * @param {string} filterKey - Filter id ('all', 'open', 'high', 'resolved').
 * @returns {Array<object>} Filtered report items.
 */
function filterReportsByKey(reports, filterKey) {
  if (filterKey === 'open') {
    return reports.filter((row) => row.status === 'Open');
  }
  if (filterKey === 'high') {
    return reports.filter((row) => row.urgency === 'High');
  }
  if (filterKey === 'resolved') {
    return reports.filter((row) => row.status === 'Resolved');
  }
  return reports;
}

/**
 * Renders report card action buttons or resolved faculty note summary.
 * @param {object} props - Report item, suspension flag, busy flag, resolve/suspend dialog handlers.
 * @returns {JSX.Element} Action bar or resolution block.
 */
function ReportCardFooter(props) {
  const { rep, isSuspended, actionBusy, onOpenResolve, onOpenSuspend } = props;
  if (rep.status !== 'Open') {
    return (
      <div className="space-y-1 border-t border-hairline pt-2 text-sm">
        <div className="font-mono text-xs tabular-nums text-slate">
          RESOLVED BY {rep.resolvedBy || 'ADMIN'} · {formatDateTime(rep.resolvedAt)}
        </div>
        {rep.resolutionNote && (
          <div className="text-ink">
            <strong>Faculty Note:</strong> {rep.resolutionNote}
          </div>
        )}
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center justify-end gap-2 border-t border-hairline pt-3">
      <Button
        variant="secondary"
        size="sm"
        disabled={actionBusy}
        onClick={() => onOpenResolve(rep.id)}
      >
        <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
        Resolve
      </Button>
      {!isSuspended && (
        <Button
          variant="danger"
          size="sm"
          disabled={actionBusy}
          onClick={() =>
            onOpenSuspend({
              userId: rep.reportedUserId,
              regId: rep.reportedRegId,
              name: rep.reportedUserName,
              reportId: rep.id,
            })
          }
        >
          <Ban className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          2-Month Suspend
        </Button>
      )}
    </div>
  );
}

function ReportMetaGrid({ rep }) {
  return (
    <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
      <div className="card-stone px-3 py-2">
        <div className="text-slate">Reported Student</div>
        <div className="mt-0.5 font-semibold tabular-nums text-ink">
          {rep.reportedUserName} <span className="font-mono text-xs">({rep.reportedRegId})</span>
        </div>
      </div>
      <div className="card-stone px-3 py-2">
        <div className="text-slate">Reporter Reg&apos;d ID</div>
        <div className="mt-0.5 font-mono font-medium tabular-nums text-ink">
          {rep.reporterRegId}
        </div>
      </div>
      <div className="card-stone px-3 py-2">
        <div className="text-slate">Related Listing</div>
        <div className="mt-0.5 truncate font-semibold text-ink">{rep.listingTitle}</div>
      </div>
    </div>
  );
}

/**
 * Renders a single anti-ragging/safety report card inside the Reports list.
 * @param {object} props - Report item, busy flag, case open callback, and modal triggers.
 * @returns {JSX.Element} Report card element.
 */
function AdminReportCard(props) {
  const { rep, actionBusy, onOpenCase, onOpenResolve, onOpenSuspend } = props;
  const isSuspended = Boolean(rep.reportedUserSuspendedUntil);
  return (
    <div
      className={`card-surface border-l-[3px] ${rep.urgency === 'High' ? 'border-l-crimson' : 'border-l-amber'} space-y-3.5 p-5`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge status={rep.urgency} />
            <Badge status={rep.status} />
            {isSuspended && <Badge status="Suspended" />}
            <span className="font-mono text-xs tabular-nums text-slate">
              LOGGED {formatDateTime(rep.createdAt)}
            </span>
          </div>
          <h3 className="font-serif text-lg font-semibold text-ink">{rep.reason}</h3>
        </div>
        <Button variant="secondary" size="sm" onClick={() => onOpenCase(rep.id)}>
          <FolderOpen className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          Open Case File
        </Button>
      </div>
      <p className="card-stone p-3.5 text-sm leading-relaxed text-ink">{rep.details}</p>
      <ReportMetaGrid rep={rep} />
      {isSuspended && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-crimson bg-crimson-tint px-3.5 py-2 font-mono text-xs font-medium text-crimson">
          <span>2-MONTH SUSPENSION ACTIVE</span>
          <span>AUTO-RESTORE ON {formatDate(rep.reportedUserSuspendedUntil)}</span>
        </div>
      )}
      <ReportCardFooter
        rep={rep}
        isSuspended={isSuspended}
        actionBusy={actionBusy}
        onOpenResolve={onOpenResolve}
        onOpenSuspend={onOpenSuspend}
      />
    </div>
  );
}

/**
 * Renders the Safety Reports list tab with filter toggles.
 * @param {object} props - Full reports list, active filter key, busy flag, callbacks.
 * @returns {JSX.Element} Safety reports view.
 */
export function AdminReportsTab(props) {
  const {
    reports,
    reportFilter,
    onFilterChange,
    actionBusy,
    onOpenCase,
    onOpenResolve,
    onOpenSuspend,
  } = props;
  const openCount = reports.filter((row) => row.status === 'Open').length;
  const highCount = reports.filter((row) => row.urgency === 'High').length;
  const resolvedCount = reports.filter((row) => row.status === 'Resolved').length;
  const filtered = filterReportsByKey(reports, reportFilter);

  const filters = [
    { id: 'all', label: `All Reports (${reports.length})` },
    { id: 'open', label: `Open (${openCount})` },
    { id: 'high', label: `High Urgency (${highCount})` },
    { id: 'resolved', label: `Resolved (${resolvedCount})` },
  ];

  return (
    <div className="space-y-4">
      <div className="card-surface inline-flex flex-wrap items-center gap-1.5 p-2">
        {filters.map((flt) => (
          <button
            key={flt.id}
            type="button"
            onClick={() => onFilterChange(flt.id)}
            className={`min-h-[44px] rounded-lg px-3.5 py-1.5 text-xs font-semibold tabular-nums transition-colors sm:min-h-[36px] ${
              reportFilter === flt.id
                ? 'bg-navy text-white'
                : 'text-slate hover:bg-paper hover:text-ink'
            }`}
          >
            {flt.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={ShieldAlert}
          title="No matching safety reports"
          description="Switch filters or wait for student-submitted conduct reports."
        />
      ) : (
        filtered.map((rep) => (
          <AdminReportCard
            key={rep.id}
            rep={rep}
            actionBusy={actionBusy}
            onOpenCase={onOpenCase}
            onOpenResolve={onOpenResolve}
            onOpenSuspend={onOpenSuspend}
          />
        ))
      )}
    </div>
  );
}
