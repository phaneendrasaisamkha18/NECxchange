/**
 * @file Detailed faculty case file view displaying frozen evidence, prior flags, and decision controls.
 * @description Coordinates CaseSummaryBanner, CaseUrgencyBox, CaseTimelineBox, and mandatory note form.
 * @module @necxchange/frontend/ui/screens/admin/AdminCaseFilePanel
 */

import { ArrowLeft, Ban, CheckCircle2, FileText, FolderOpen } from 'lucide-react';
import { REPORT_TEXTAREA_ROWS } from '../../../lib/constants.js';
import { formatDateTime } from '../../../lib/format.js';
import { Badge } from '../../components/Badge.jsx';
import { Button } from '../../components/Button.jsx';
import { EmptyState, ErrorState, LoadingState } from '../../components/EmptyState.jsx';
import { TextAreaInput } from '../../components/FormField.jsx';
import {
  CaseFrozenEvidenceSection,
  CaseSummaryBanner,
  CaseTimelineBox,
  CaseUrgencyBox,
} from './AdminCaseSections.jsx';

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

function CaseDecisionSection(props) {
  const { report } = props;
  return (
    <section className="card-surface space-y-3 border-t-[3px] border-t-ink p-5">
      <div className="flex items-center gap-2">
        <FileText className="h-4 w-4 text-ink" strokeWidth={1.75} aria-hidden="true" />
        <h3 className="font-display text-lg font-semibold text-ink">
          Faculty Decision &amp; Mandatory Note
        </h3>
      </div>
      {report.status === 'Open' ? (
        <OpenCaseDecisionForm {...props} />
      ) : (
        <div className="card-stone space-y-1.5 p-3.5 text-sm">
          <div className="text-xs font-semibold text-accent-text">
            Resolved by {report.resolvedBy || 'Faculty Admin'} · {formatDateTime(report.resolvedAt)}
          </div>
          <p className="text-ink">{report.resolutionNote || 'Resolved by Faculty Admin.'}</p>
        </div>
      )}
    </section>
  );
}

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
            <h3 className="font-display text-lg font-semibold text-ink">
              Prior History ({priorReports.length} reports, {priorFlags.length} OTP flags)
            </h3>
            {priorReports.length === 0 && priorFlags.length === 0 ? (
              <p className="text-sm text-ink-soft">No earlier conduct reports or flags recorded.</p>
            ) : (
              priorReports.map((pr) => (
                <div key={pr.id} className="card-stone p-3 text-sm">
                  <div className="font-semibold text-ink">{pr.reason}</div>
                  <p className="text-ink-soft">{pr.details}</p>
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
 *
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
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-accent-text hover:underline"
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
