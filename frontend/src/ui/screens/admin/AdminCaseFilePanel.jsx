/**
 * @file Detailed faculty case file view displaying frozen evidence, prior flags, and decision controls.
 * @description Coordinates CaseSummaryBanner, CaseUrgencyBox, CaseTimelineBox, and mandatory note form.
 * @module @necxchange/frontend/ui/screens/admin/AdminCaseFilePanel
 */

import { ArrowLeft, Ban, CheckCircle2, FileText, FolderOpen } from 'lucide-react';
import { REPORT_TEXTAREA_ROWS } from '../../../lib/constants.js';
import { formatCurrency, formatDateTime } from '../../../lib/format.js';
import { Badge } from '../../components/Badge.jsx';
import { Button } from '../../components/Button.jsx';
import { EmptyState, ErrorState, LoadingState } from '../../components/EmptyState.jsx';
import { TextAreaInput } from '../../components/FormField.jsx';
import { CaseSummaryBanner, CaseTimelineBox, CaseUrgencyBox } from './AdminCaseSections.jsx';

/**
 * Formats single party inspection label cleanly.
 * @param {object | undefined} side - Inspection party record.
 * @returns {string} Status copy.
 */
function inspectionLabel(side) {
  return side && side.confirmedAt ? 'Confirmed' : 'Pending';
}

/**
 * Formats frozen snapshot price and inspection labels cleanly outside render.
 * @param {object} snapshot - Frozen evidence object captured when report was filed.
 * @returns {object} Display labels for snapshot summary.
 */
function buildSnapshotMeta(snapshot) {
  return {
    priceLabel: snapshot.mode === 'Donate' ? 'Free (Rs. 0)' : formatCurrency(snapshot.price),
    sellerOk: inspectionLabel(snapshot.inspection?.seller),
    buyerOk: inspectionLabel(snapshot.inspection?.buyer),
    lockedBuyer: snapshot.lockedBuyerRegId || 'None',
  };
}

/**
 * Renders frozen evidence snapshot captured at the exact moment a report was filed.
 * @param {object} props - Optional frozen snapshot object.
 * @returns {JSX.Element} Evidence card section.
 */
function CaseFrozenEvidenceSection(props) {
  const { snapshot } = props;
  if (!snapshot) {
    return (
      <section className="card-surface space-y-3 border-t-[3px] border-t-navy p-5">
        <h3 className="font-serif text-lg font-semibold text-ink">Evidence Frozen at Filing</h3>
        <p className="text-sm text-slate">No frozen snapshot captured for this report.</p>
      </section>
    );
  }
  const meta = buildSnapshotMeta(snapshot);

  return (
    <section className="card-surface space-y-3 border-t-[3px] border-t-navy p-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-serif text-lg font-semibold text-ink">Evidence Frozen at Filing</h3>
        {snapshot.capturedAt && (
          <span className="font-mono text-xs tabular-nums text-slate">
            {formatDateTime(snapshot.capturedAt)}
          </span>
        )}
      </div>
      <div className="card-stone space-y-1.5 p-3 text-sm tabular-nums">
        <div className="flex justify-between gap-2">
          <span className="text-slate">Listing Status</span>
          <span className="font-mono font-medium text-ink">
            {snapshot.listingStatus} ({snapshot.mode})
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-slate">Price / Spot</span>
          <span className="font-mono font-medium text-ink">
            {meta.priceLabel} · {snapshot.meetUpSpot}
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-slate">Seller / Locked Buyer</span>
          <span className="font-mono font-medium text-ink">
            {snapshot.sellerRegId} / {meta.lockedBuyer}
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-slate">Inspections</span>
          <span className="font-mono text-xs text-ink">
            Seller: {meta.sellerOk} · Buyer: {meta.buyerOk}
          </span>
        </div>
      </div>
    </section>
  );
}

function OpenCaseDecisionForm(props) {
  const {
    report,
    isSuspended,
    caseNote,
    caseNoteError,
    actionBusy,
    onNoteChange,
    onResolve,
    onSuspend,
  } = props;
  return (
    <div className="space-y-3">
      <TextAreaInput
        id="case-faculty-note"
        label="Written Faculty Review Note"
        required
        rows={REPORT_TEXTAREA_ROWS}
        placeholder="Enter mandatory written justification before resolving or suspending..."
        value={caseNote}
        onChange={(event) => onNoteChange(event.target.value)}
        error={caseNoteError}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={actionBusy}
          onClick={() => onResolve(report.id)}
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
              onSuspend({
                userId: report.reportedUserId,
                regId: report.reportedRegId,
                name: report.reportedUserName,
                reportId: report.id,
              })
            }
          >
            <Ban className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            2-Month Suspend
          </Button>
        )}
      </div>
    </div>
  );
}

/**
 * Renders Faculty decision form enforcing mandatory written notes for Resolve and Suspend.
 * @param {object} props - Report object, suspension flag, note state/error, busy flag, callbacks.
 * @returns {JSX.Element} Decision panel container.
 */
function CaseDecisionSection(props) {
  const { report } = props;
  return (
    <section className="card-surface space-y-3 border-t-[3px] border-t-navy p-5">
      <div className="flex items-center gap-2">
        <FileText className="h-4 w-4 text-navy" strokeWidth={1.75} aria-hidden="true" />
        <h3 className="font-serif text-lg font-semibold text-ink">
          Faculty Decision &amp; Mandatory Note
        </h3>
      </div>
      {report.status === 'Open' ? (
        <OpenCaseDecisionForm {...props} />
      ) : (
        <div className="card-stone space-y-1.5 p-3.5 text-sm">
          <div className="font-mono text-xs font-medium uppercase text-emerald">
            RESOLVED BY {report.resolvedBy || 'FACULTY ADMIN'} · {formatDateTime(report.resolvedAt)}
          </div>
          <p className="text-ink">{report.resolutionNote || 'Resolved by Faculty Admin.'}</p>
        </div>
      )}
    </section>
  );
}

/**
 * Renders the 2-column case details body with prior records, evidence snapshot, and decision form.
 * @param {object} props - Loaded case data bundle, suspension flag, and decision props.
 * @returns {JSX.Element} Two-column case workspace.
 */
function LoadedCaseContent(props) {
  const {
    caseData,
    isSuspended,
    caseNote,
    caseNoteError,
    actionBusy,
    onNoteChange,
    onResolve,
    onSuspend,
  } = props;
  const { report, reportedUser, timeline, priorReports, priorFlags } = caseData;

  return (
    <>
      <CaseSummaryBanner report={report} reportedUser={reportedUser} isSuspended={isSuspended} />
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <CaseUrgencyBox report={report} />
          <CaseTimelineBox timeline={timeline} />
          <section className="card-surface space-y-2.5 p-5">
            <h3 className="font-serif text-lg font-semibold text-ink">
              Prior History ({priorReports.length} reports, {priorFlags.length} OTP flags)
            </h3>
            {priorReports.length === 0 && priorFlags.length === 0 ? (
              <p className="text-sm text-slate">No earlier conduct reports or flags recorded.</p>
            ) : (
              priorReports.map((pr) => (
                <div key={pr.id} className="card-stone p-3 text-sm">
                  <div className="font-semibold text-ink">{pr.reason}</div>
                  <p className="text-slate">{pr.details}</p>
                </div>
              ))
            )}
          </section>
        </div>
        <div className="space-y-5 lg:col-span-5">
          <CaseFrozenEvidenceSection snapshot={report.evidenceSnapshot} />
          <CaseDecisionSection
            report={report}
            isSuspended={isSuspended}
            caseNote={caseNote}
            caseNoteError={caseNoteError}
            actionBusy={actionBusy}
            onNoteChange={onNoteChange}
            onResolve={onResolve}
            onSuspend={onSuspend}
          />
        </div>
      </div>
    </>
  );
}

/**
 * Renders full Faculty Case File screen body with prior flags/reports, frozen evidence, and actions.
 * @param {object} props - Loading/error state, case bundle, note state/handlers, and navigation callbacks.
 * @returns {JSX.Element} Complete case file view.
 */
export function CaseFilePanel(props) {
  const { caseLoading, caseError, caseData, onRetry, onBack } = props;
  if (caseLoading) {
    return <LoadingState message="Loading faculty case file..." />;
  }
  if (caseError) {
    return <ErrorState message={caseError} onRetry={onRetry} />;
  }
  if (!caseData?.report) {
    return (
      <EmptyState
        icon={FolderOpen}
        title="Case file not found"
        description="The requested safety report could not be located."
        actionLabel="Back to Safety Reports"
        onAction={onBack}
      />
    );
  }

  const { report } = caseData;
  const isSuspended = Boolean(report.reportedUserSuspendedUntil);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-teal hover:underline"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          Back to Safety Reports
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <Badge status={report.urgency} />
          <Badge status={report.status} />
          {isSuspended && <Badge status="Suspended" />}
        </div>
      </div>
      <LoadedCaseContent
        caseData={caseData}
        isSuspended={isSuspended}
        caseNote={props.caseNote}
        caseNoteError={props.caseNoteError}
        actionBusy={props.actionBusy}
        onNoteChange={props.onNoteChange}
        onResolve={props.onResolve}
        onSuspend={props.onSuspend}
      />
    </div>
  );
}
