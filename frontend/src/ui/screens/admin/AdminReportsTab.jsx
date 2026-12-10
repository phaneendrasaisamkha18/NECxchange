/**
 * @file Admin Safety Reports list and filter controls tab.
 * @description Renders filtered incident reports with urgency styling, case links, and faculty action buttons.
 * @module @necxchange/frontend/ui/screens/admin/AdminReportsTab
 */

import { Ban, CheckCircle2, FolderOpen, ShieldAlert } from 'lucide-react';
import { formatDate, formatDateTime, formatPersonName } from '../../../lib/format.js';
import { Badge } from '../../components/Badge.jsx';
import { Button } from '../../components/Button.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { IdText } from '../../components/IdText.jsx';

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

function ReportCardFooter(props) {
  const { rep, isSuspended, actionBusy, onOpenResolve, onOpenSuspend } = props;
  if (rep.status !== 'Open') {
    return (
      <div className="space-y-1 border-t border-border pt-2 text-sm">
        <div className="text-xs tabular-nums text-ink-soft">
          Resolved by {rep.resolvedBy || 'Faculty Admin'} · {formatDateTime(rep.resolvedAt)}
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
    <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-3">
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
        <div className="text-ink-soft">Reported Student</div>
        <div className="mt-0.5 font-semibold tabular-nums text-ink">
          {formatPersonName(rep.reportedUserName)}{' '}
          <IdText className="text-xs font-normal text-ink-soft">({rep.reportedRegId})</IdText>
        </div>
      </div>
      <div className="card-stone px-3 py-2">
        <div className="text-ink-soft">Reporter Reg&apos;d ID</div>
        <div className="mt-0.5 font-medium text-ink">
          <IdText>{rep.reporterRegId}</IdText>
        </div>
      </div>
      <div className="card-stone px-3 py-2">
        <div className="text-ink-soft">Related Listing</div>
        <div className="mt-0.5 truncate font-semibold text-ink">{rep.listingTitle}</div>
      </div>
    </div>
  );
}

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
            <span className="text-xs tabular-nums text-ink-soft">
              Logged {formatDateTime(rep.createdAt)}
            </span>
          </div>
          <h3 className="font-display text-lg font-semibold text-ink">{rep.reason}</h3>
        </div>
        <Button variant="secondary" size="sm" onClick={() => onOpenCase(rep.id)}>
          <FolderOpen className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          Open Case File
        </Button>
      </div>
      <p className="card-stone p-3.5 text-sm leading-relaxed text-ink">{rep.details}</p>
      <ReportMetaGrid rep={rep} />
      {isSuspended && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-crimson bg-crimson-tint px-3.5 py-2 text-xs font-semibold text-crimson">
          <span>2-Month Suspension Active</span>
          <span>Auto-restore on {formatDate(rep.reportedUserSuspendedUntil)}</span>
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
 *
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
                ? 'bg-ink text-card'
                : 'text-ink-soft hover:bg-canvas hover:text-ink'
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
