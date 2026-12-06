import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ShieldCheck,
  ShieldAlert,
  KeyRound,
  Ban,
  CheckCircle2,
  ArrowLeft,
  AlertTriangle,
  FileCheck2,
  Scale,
  FileText,
  Upload,
  Clock,
  FolderOpen,
  X,
} from 'lucide-react';
import { ADMIN_DEMO_PIN } from '../../lib/constants';
import { formatCurrency, formatDate, formatDateTime } from '../../lib/format';
import * as services from '../../services';
import { useApp } from '../../state/AppContext';
import { AdminShell } from '../components/AdminShell';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { EmptyState, ErrorState, LoadingState } from '../components/EmptyState';
import { TextAreaInput, TextInput } from '../components/FormField';
import { ToastBanner } from '../components/ToastBanner';

const SAMPLE_ROSTER_CSV = `RegId,Gender,Year,Branch
24NEC0000593,Female,1st,CSE
23NEC0000602,Male,2nd,Mechanical`;

function FacultyActionModal({ dialog, note, noteError, busy, onNoteChange, onConfirm, onCancel }) {
  if (!dialog) return null;
  const isSuspend = dialog.type === 'suspend';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F223A]/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="faculty-action-title"
    >
      <div className="card-surface w-full max-w-md space-y-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="faculty-action-title"
              className="font-serif text-lg font-semibold text-[#18181B]"
            >
              {isSuspend ? 'Suspend Student Account (2 Months)?' : 'Resolve Conduct Report?'}
            </h2>
            <p className="mt-0.5 text-xs text-[#475569]">
              {isSuspend
                ? `Blocks ${dialog.name} (${dialog.regId}) for 2 months with automatic restoration, clears active listings, and unlocks queues.`
                : `Mark report ${dialog.reportId} resolved and archive your written review note.`}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close modal"
            className="rounded p-1 text-[#475569] hover:text-[#18181B]"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <TextAreaInput
          id="faculty-modal-note"
          label="Mandatory Written Faculty Note"
          required
          rows={3}
          placeholder="Document the evidence reviewed and justification for this decision..."
          value={note}
          onChange={(e) => onNoteChange(e.target.value)}
          error={noteError}
        />

        <div className="flex items-center justify-end gap-2 border-t border-[#DCD9D0] pt-3">
          <Button variant="secondary" size="sm" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button
            variant={isSuspend ? 'danger' : 'primary'}
            size="sm"
            loading={busy}
            onClick={onConfirm}
          >
            {isSuspend ? 'Confirm 2-Month Suspend' : 'Confirm Resolve'}
          </Button>
        </div>
      </div>
    </div>
  );
}

function CaseFilePanel({
  caseLoading,
  caseError,
  caseData,
  caseNote,
  caseNoteError,
  actionBusy,
  onNoteChange,
  onResolve,
  onSuspend,
  onRetry,
  onBack,
}) {
  if (caseLoading) return <LoadingState message="Loading faculty case file..." />;
  if (caseError) return <ErrorState message={caseError} onRetry={onRetry} />;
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

  const { report, reportedUser, timeline, priorReports, priorFlags } = caseData;
  const isSuspended = Boolean(report.reportedUserSuspendedUntil);
  const snapshot = report.evidenceSnapshot;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#163052] hover:underline"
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

      <section className="card-surface space-y-4 border-t-[3px] border-t-[#163052] p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="font-mono text-[11px] font-semibold tabular-nums text-[#475569]">
              CASE FILE {report.id.toUpperCase()} · FILED {formatDateTime(report.createdAt)}
            </div>
            <h2 className="font-serif text-xl font-semibold text-[#18181B] sm:text-2xl">
              {report.reason}
            </h2>
          </div>
          <span className="rounded border border-[#E4E1D8] bg-[#F2F0EA] px-2.5 py-1 font-mono text-xs font-semibold text-[#18181B]">
            Listing: {report.listingTitle}
          </span>
        </div>

        <p className="card-stone p-3.5 text-sm leading-relaxed text-[#18181B]">{report.details}</p>

        <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
          <div className="card-stone p-3">
            <div className="text-[#475569]">Reported Student</div>
            <div className="mt-0.5 font-semibold tabular-nums text-[#18181B]">
              {report.reportedUserName} <span className="font-mono">({report.reportedRegId})</span>
            </div>
            {report.reportedHallTicket && (
              <div className="font-mono text-[11px] tabular-nums text-[#475569]">
                HT: {report.reportedHallTicket}
              </div>
            )}
            {reportedUser && (
              <div className="mt-0.5 font-mono text-[11px] text-[#475569]">
                {reportedUser.year} Yr {reportedUser.branch} · {reportedUser.gender} Portal
              </div>
            )}
          </div>

          <div className="card-stone p-3">
            <div className="text-[#475569]">Reporter Reg&apos;d ID</div>
            <div className="mt-0.5 font-mono font-semibold tabular-nums text-[#18181B]">
              {report.reporterRegId}
            </div>
          </div>

          <div className="card-stone p-3">
            <div className="text-[#475569]">Account Standing</div>
            <div className="mt-0.5 font-mono font-semibold tabular-nums text-[#18181B]">
              {isSuspended
                ? `SUSPENDED UNTIL ${formatDate(report.reportedUserSuspendedUntil)}`
                : 'ACTIVE STANDING'}
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <section className="card-surface space-y-3 p-5">
            <div className="flex items-center gap-2">
              <AlertTriangle
                className="h-4 w-4 text-[#163052]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <h3 className="font-serif text-base font-semibold text-[#18181B]">
                Urgency Reason Codes
              </h3>
            </div>
            {!report.urgencyReasons || report.urgencyReasons.length === 0 ? (
              <p className="text-xs text-[#475569]">
                Classified as {report.urgency} urgency by default triage rule.
              </p>
            ) : (
              <div className="space-y-2">
                {report.urgencyReasons.map((reasonItem, idx) => (
                  <div
                    key={`${reasonItem.code}-${idx}`}
                    className="card-stone flex flex-wrap items-center justify-between gap-2 p-3 text-xs"
                  >
                    <div className="space-y-0.5">
                      <span className="font-mono text-[11px] font-bold text-[#163052]">
                        {reasonItem.code}
                      </span>
                      <p className="text-[#475569]">{reasonItem.rule}</p>
                    </div>
                    <Badge status={reasonItem.severity || report.urgency} />
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="card-surface space-y-3 p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-[#163052]" strokeWidth={1.75} aria-hidden="true" />
                <h3 className="font-serif text-base font-semibold text-[#18181B]">
                  Order, Queue &amp; OTP Timeline
                </h3>
              </div>
              <span className="font-mono text-[10px] font-semibold text-[#475569]">
                {timeline.length} EVENTS
              </span>
            </div>
            {timeline.length === 0 ? (
              <p className="text-xs text-[#475569]">
                No timeline events recorded for this order yet.
              </p>
            ) : (
              <ol className="space-y-2.5">
                {timeline.map((ev) => (
                  <li
                    key={ev.id}
                    className="card-stone flex items-start justify-between gap-3 p-3 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="font-mono text-[10px] font-bold uppercase text-[#163052]">
                        {ev.eventType}
                      </div>
                      <p className="text-[#18181B]">{ev.note}</p>
                      <div className="font-mono text-[10px] text-[#64748B]">
                        Actor: {ev.actorRegId || '-'} {ev.targetRegId ? `-> ${ev.targetRegId}` : ''}
                      </div>
                    </div>
                    <span className="whitespace-nowrap font-mono text-[10px] tabular-nums text-[#475569]">
                      {formatDateTime(ev.createdAt)}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="card-surface space-y-3 p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-serif text-base font-semibold text-[#18181B]">
                Prior Reports &amp; Wrong-OTP Flags ({report.reportedRegId})
              </h3>
            </div>
            {priorReports.length === 0 && priorFlags.length === 0 ? (
              <p className="text-xs text-[#475569]">
                No earlier conduct reports or wrong-OTP flags recorded for this student.
              </p>
            ) : (
              <div className="space-y-2.5">
                {priorReports.map((pr) => (
                  <div key={pr.id} className="card-stone space-y-1 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#18181B]">{pr.reason}</span>
                      <div className="flex items-center gap-1.5">
                        <Badge status={pr.urgency} />
                        <Badge status={pr.status} />
                      </div>
                    </div>
                    <p className="text-[#475569]">{pr.details}</p>
                    <div className="font-mono text-[10px] tabular-nums text-[#64748B]">
                      Filed {formatDateTime(pr.createdAt)} · Listing: {pr.listingTitle}
                    </div>
                  </div>
                ))}
                {priorFlags.map((pf) => (
                  <div
                    key={pf.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#FDE68A] bg-[#FEFCE8] p-3 text-xs"
                  >
                    <div>
                      <div className="font-mono text-[10px] font-bold text-[#92400E]">
                        3 WRONG-OTP FLAG · {pf.listingTitle}
                      </div>
                      <div className="font-mono text-[10px] tabular-nums text-[#475569]">
                        Flagged {formatDateTime(pf.flaggedAt)}
                      </div>
                    </div>
                    <span className="font-mono text-[10px] font-semibold text-[#92400E]">
                      Blocked until {formatDate(pf.blockedUntil)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="space-y-5 lg:col-span-5">
          <section className="card-surface space-y-3 border-t-[3px] border-t-[#163052] p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-serif text-base font-semibold text-[#18181B]">
                Evidence Frozen at Filing
              </h3>
              {snapshot?.capturedAt && (
                <span className="font-mono text-[10px] tabular-nums text-[#475569]">
                  {formatDateTime(snapshot.capturedAt)}
                </span>
              )}
            </div>

            {!snapshot ? (
              <p className="text-xs text-[#475569]">No frozen snapshot captured for this report.</p>
            ) : (
              <div className="space-y-2.5 text-xs">
                <div className="card-stone space-y-1.5 p-3 tabular-nums">
                  <div className="flex justify-between gap-2">
                    <span className="text-[#475569]">Listing Status</span>
                    <span className="font-mono font-semibold text-[#18181B]">
                      {snapshot.listingStatus} ({snapshot.mode})
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#475569]">Price</span>
                    <span className="font-mono font-semibold text-[#18181B]">
                      {snapshot.mode === 'Donate' ? 'Free (Rs. 0)' : formatCurrency(snapshot.price)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#475569]">Meet-up Spot</span>
                    <span className="font-mono font-semibold text-[#18181B]">
                      {snapshot.meetUpSpot} ({snapshot.meetUpTime})
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#475569]">Seller / Locked Buyer</span>
                    <span className="font-mono font-semibold text-[#18181B]">
                      {snapshot.sellerRegId} / {snapshot.lockedBuyerRegId || 'None'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#475569]">OTP State</span>
                    <span className="font-mono font-semibold text-[#18181B]">
                      {snapshot.otpPending ? 'ACTIVE' : 'NONE'} · {snapshot.otpAttempts || 0}/3
                      attempts
                    </span>
                  </div>
                </div>

                <div className="card-stone space-y-1 p-3">
                  <div className="font-mono text-[10px] font-semibold uppercase text-[#475569]">
                    Inspection Snapshot
                  </div>
                  <div className="text-[#18181B]">
                    Seller:{' '}
                    {snapshot.inspection?.seller?.confirmedAt
                      ? `Confirmed (${formatDateTime(snapshot.inspection.seller.confirmedAt)})`
                      : 'Pending'}
                  </div>
                  <div className="text-[#18181B]">
                    Buyer:{' '}
                    {snapshot.inspection?.buyer?.confirmedAt
                      ? `Confirmed (${formatDateTime(snapshot.inspection.buyer.confirmedAt)})`
                      : 'Pending'}
                  </div>
                </div>

                <div className="card-stone space-y-1.5 p-3">
                  <div className="font-mono text-[10px] font-semibold uppercase text-[#475569]">
                    Frozen Queue ({snapshot.queueSnapshot?.length || 0})
                  </div>
                  {!snapshot.queueSnapshot || snapshot.queueSnapshot.length === 0 ? (
                    <div className="text-[#475569]">Queue empty at time of report.</div>
                  ) : (
                    <ul className="space-y-1">
                      {snapshot.queueSnapshot.map((q) => (
                        <li key={q.id} className="font-mono text-[11px] text-[#18181B]">
                          #{q.position} {q.buyerName} ({q.buyerRegId}) — {q.status.toUpperCase()}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </section>

          <section className="card-surface space-y-3 border-t-[3px] border-t-[#163052] p-5">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-[#163052]" strokeWidth={1.75} aria-hidden="true" />
              <h3 className="font-serif text-base font-semibold text-[#18181B]">
                Faculty Decision &amp; Mandatory Note
              </h3>
            </div>

            {report.status === 'Open' ? (
              <div className="space-y-3">
                <TextAreaInput
                  id="case-faculty-note"
                  label="Written Faculty Review Note"
                  required
                  rows={4}
                  placeholder="Enter mandatory written justification before resolving or suspending..."
                  value={caseNote}
                  onChange={(e) => onNoteChange(e.target.value)}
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
            ) : (
              <div className="card-stone space-y-1.5 p-3.5 text-xs">
                <div className="font-mono text-[10px] font-semibold uppercase text-[#15803D]">
                  RESOLVED BY {report.resolvedBy || 'FACULTY ADMIN'} ·{' '}
                  {formatDateTime(report.resolvedAt)}
                </div>
                <p className="text-sm text-[#18181B]">
                  {report.resolutionNote || 'Resolved by Faculty Admin.'}
                </p>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

export function AdminPortalScreen() {
  const { reportId } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { resetDemoData, refreshSession } = useApp();

  const [unlocked, setUnlocked] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [activeTab, setActiveTab] = useState(() => searchParams.get('tab') || 'overview');
  const [reportFilter, setReportFilter] = useState('all');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [stats, setStats] = useState(null);
  const [reports, setReports] = useState([]);
  const [flags, setFlags] = useState([]);
  const [auditEvents, setAuditEvents] = useState([]);
  const [roster, setRoster] = useState([]);
  const [rosterCsv, setRosterCsv] = useState('');
  const [rosterSearch, setRosterSearch] = useState('');
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const [caseLoading, setCaseLoading] = useState(false);
  const [caseError, setCaseError] = useState('');
  const [caseData, setCaseData] = useState(null);
  const [caseNote, setCaseNote] = useState('');
  const [caseNoteError, setCaseNoteError] = useState('');

  const [actionDialog, setActionDialog] = useState(null);
  const [modalNote, setModalNote] = useState('');
  const [modalNoteError, setModalNoteError] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    const [statsRes, reportsRes, flagsRes, auditRes, rosterRes] = await Promise.all([
      services.getStats(),
      services.getReports({ adminVerified: true }),
      services.getWrongOtpFlags({ adminVerified: true }),
      services.getAuditEvents({ adminVerified: true }),
      services.getRoster({ adminVerified: true }),
    ]);
    setLoading(false);

    if (!statsRes.ok || !reportsRes.ok || !flagsRes.ok || !auditRes.ok || !rosterRes.ok) {
      setError(
        statsRes.error ||
          reportsRes.error ||
          flagsRes.error ||
          auditRes.error ||
          rosterRes.error ||
          'Failed to load admin data.'
      );
      return;
    }

    setStats(statsRes.data.stats);
    setReports(reportsRes.data.reports);
    setFlags(flagsRes.data.flags);
    setAuditEvents(auditRes.data.events);
    setRoster(rosterRes.data.roster);
  }, []);

  const loadCaseFile = useCallback(async (targetReportId) => {
    if (!targetReportId) {
      setCaseData(null);
      return;
    }
    setCaseLoading(true);
    setCaseError('');
    const res = await services.getReportCaseFile({ adminVerified: true, reportId: targetReportId });
    setCaseLoading(false);
    if (!res.ok) {
      setCaseError(res.error);
      return;
    }
    setCaseData(res.data);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const res = await services.getAdminSession();
      if (!active) return;
      const isUnlocked = Boolean(res.ok && res.data.unlocked);
      setUnlocked(isUnlocked);
      setCheckingAuth(false);
      if (isUnlocked) {
        await loadDashboard();
        if (active && reportId) {
          await loadCaseFile(reportId);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [loadDashboard, loadCaseFile, reportId]);

  const effectiveTab = reportId ? 'reports' : searchParams.get('tab') || activeTab;

  const handleSelectTab = (tabId) => {
    setActiveTab(tabId);
    if (reportId || searchParams.get('tab')) {
      navigate(`/admin?tab=${tabId}`);
    }
  };

  const handleUnlock = async (e) => {
    e.preventDefault();
    setPinError('');
    const res = await services.verifyAdminPin({ pin: pinInput });
    if (!res.ok) {
      setPinError(res.error);
      return;
    }
    setUnlocked(true);
    setPinInput('');
    await loadDashboard();
    if (reportId) {
      await loadCaseFile(reportId);
    }
  };

  const handleLock = async () => {
    await services.lockAdminSession();
    setUnlocked(false);
  };

  const executeResolve = async (targetReportId, noteText) => {
    setActionBusy(true);
    setFeedback({ type: '', message: '' });
    const res = await services.resolveReport({
      adminVerified: true,
      reportId: targetReportId,
      note: noteText,
    });
    setActionBusy(false);
    if (!res.ok) {
      setFeedback({ type: 'error', message: res.error });
      return false;
    }
    setFeedback({ type: 'success', message: 'Report resolved with faculty note.' });
    await Promise.all([loadDashboard(), reportId ? loadCaseFile(reportId) : Promise.resolve()]);
    return true;
  };

  const executeSuspend = async ({ userId, regId, name, targetReportId, noteText }) => {
    setActionBusy(true);
    const res = await services.suspendUser({
      adminVerified: true,
      userId,
      reportId: targetReportId,
      note: noteText,
    });
    setActionBusy(false);
    if (!res.ok) {
      setFeedback({ type: 'error', message: res.error });
      return false;
    }
    setFeedback({
      type: 'success',
      message: `${name} (${regId}) suspended for 2 months. Auto-restoration scheduled for ${formatDate(
        res.data.suspendedUntil
      )}.`,
    });
    await Promise.all([
      loadDashboard(),
      refreshSession(),
      reportId ? loadCaseFile(reportId) : Promise.resolve(),
    ]);
    return true;
  };

  const handleCaseResolve = async (targetReportId) => {
    if (!caseNote.trim()) {
      setCaseNoteError('A written faculty note is required before resolving a report.');
      return;
    }
    setCaseNoteError('');
    const ok = await executeResolve(targetReportId, caseNote.trim());
    if (ok) setCaseNote('');
  };

  const handleCaseSuspend = async ({ userId, regId, name, reportId: targetReportId }) => {
    if (!caseNote.trim()) {
      setCaseNoteError('A written faculty note is required before suspending an account.');
      return;
    }
    setCaseNoteError('');
    const ok = await executeSuspend({
      userId,
      regId,
      name,
      targetReportId,
      noteText: caseNote.trim(),
    });
    if (ok) setCaseNote('');
  };

  const handleModalConfirm = async () => {
    if (!actionDialog) return;
    if (!modalNote.trim()) {
      setModalNoteError('Written faculty note is required.');
      return;
    }
    setModalNoteError('');
    let ok = false;
    if (actionDialog.type === 'resolve') {
      ok = await executeResolve(actionDialog.reportId, modalNote.trim());
    } else {
      ok = await executeSuspend({
        userId: actionDialog.userId,
        regId: actionDialog.regId,
        name: actionDialog.name,
        targetReportId: actionDialog.reportId,
        noteText: modalNote.trim(),
      });
    }
    if (ok) {
      setActionDialog(null);
      setModalNote('');
    }
  };

  const handleUploadRosterFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setRosterCsv(text);
  };

  const handleSubmitRosterCsv = async (e) => {
    e.preventDefault();
    setActionBusy(true);
    setFeedback({ type: '', message: '' });
    const res = await services.uploadRosterCsv({ adminVerified: true, csvText: rosterCsv });
    setActionBusy(false);
    if (!res.ok) {
      setFeedback({ type: 'error', message: res.error });
      return;
    }
    setFeedback({
      type: 'success',
      message: `Roster updated: ${res.data.addedCount} added, ${res.data.updatedCount} updated (${res.data.totalCount} total students).`,
    });
    await loadDashboard();
  };

  const handleResetDemo = async () => {
    await resetDemoData();
    setFeedback({
      type: 'success',
      message: 'Sample campus dataset restored across Student and Admin portals.',
    });
    await loadDashboard();
    if (reportId) {
      await loadCaseFile(reportId);
    }
  };

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <LoadingState message="Checking Admin session..." />
      </div>
    );
  }

  if (!unlocked) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center p-4">
        <div className="w-full max-w-md space-y-4">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#163052] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Back to Student Portal
          </Link>

          <div className="card-surface space-y-5 border-t-[4px] border-t-[#0F223A] p-6">
            <div className="flex items-center gap-3 border-b border-[#DCD9D0] pb-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0F223A] text-white">
                <ShieldCheck className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              </div>
              <div>
                <h1 className="font-serif text-xl font-semibold text-[#18181B]">
                  Faculty / Anti-Ragging Admin Portal
                </h1>
                <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#163052]">
                  GOVERNANCE CONSOLE · PROTOTYPE ONLY
                </p>
              </div>
            </div>

            <div className="card-stone p-3.5 text-xs leading-relaxed text-[#475569]">
              <strong className="text-[#18181B]">Prototype PIN:</strong> Enter{' '}
              <code className="rounded border border-[#DCD9D0] bg-white px-1.5 py-0.5 font-mono font-bold text-[#18181B]">
                {ADMIN_DEMO_PIN}
              </code>{' '}
              to review case files, enforce 2-month suspensions with mandatory notes, and manage the
              NEC Roster.
            </div>

            <form onSubmit={handleUnlock} className="space-y-4">
              <TextInput
                id="admin-pin"
                label="Faculty Admin Access PIN"
                type="password"
                inputMode="numeric"
                required
                className="font-mono tracking-widest"
                placeholder={`Enter ${ADMIN_DEMO_PIN}`}
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                error={pinError}
              />
              <Button type="submit" size="lg" fullWidth>
                Unlock Governance Dashboard
              </Button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  const openReports = reports.filter((r) => r.status === 'Open');
  const activeSuspensionsCount = new Set(
    reports.filter((r) => Boolean(r.reportedUserSuspendedUntil)).map((r) => r.reportedUserId)
  ).size;

  const filteredReports = reports.filter((rep) => {
    if (reportFilter === 'open') return rep.status === 'Open';
    if (reportFilter === 'high') return rep.urgency === 'High';
    if (reportFilter === 'resolved') return rep.status === 'Resolved';
    return true;
  });

  const filteredRoster = roster.filter((entry) => {
    const q = rosterSearch.trim().toLowerCase();
    if (!q) return true;
    return `${entry.regId} ${entry.gender} ${entry.year} ${entry.branch} ${entry.studentName || ''}`
      .toLowerCase()
      .includes(q);
  });

  return (
    <AdminShell
      activeTab={effectiveTab}
      onSelectTab={handleSelectTab}
      openReportCount={openReports.length}
      flagCount={flags.length}
      rosterCount={roster.length}
      onResetDemo={handleResetDemo}
      onLockAdmin={handleLock}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1F3A5C] bg-[#0F223A] p-5 text-white">
        <div className="space-y-1">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#B6C7DC]">
            NARAYANA ENGINEERING COLLEGE (NEC), NELLORE · ANTI-RAGGING &amp; DISCIPLINARY CONSOLE
          </div>
          <h1 className="font-serif text-2xl font-semibold text-white sm:text-3xl">
            {reportId
              ? 'Faculty Case File'
              : effectiveTab === 'overview'
                ? 'Governance Overview & Audit Log'
                : effectiveTab === 'reports'
                  ? 'Anti-Ragging & Conduct Reports'
                  : effectiveTab === 'roster'
                    ? 'NEC Student Roster Management'
                    : 'Wrong-OTP Handover Flags'}
          </h1>
        </div>
        <span className="rounded border border-[#2D4F7A] bg-[#163052] px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#E2E8F0]">
          FACULTY ADMIN · PROTOTYPE
        </span>
      </div>

      {feedback.message && (
        <ToastBanner
          type={feedback.type}
          message={feedback.message}
          onDismiss={() => setFeedback({ type: '', message: '' })}
        />
      )}

      {reportId ? (
        <CaseFilePanel
          caseLoading={caseLoading}
          caseError={caseError}
          caseData={caseData}
          caseNote={caseNote}
          caseNoteError={caseNoteError}
          actionBusy={actionBusy}
          onNoteChange={(val) => {
            setCaseNote(val);
            if (caseNoteError) setCaseNoteError('');
          }}
          onResolve={handleCaseResolve}
          onSuspend={handleCaseSuspend}
          onRetry={() => loadCaseFile(reportId)}
          onBack={() => navigate('/admin?tab=reports')}
        />
      ) : loading ? (
        <LoadingState message="Loading governance metrics and reports..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadDashboard} />
      ) : (
        <>
          {effectiveTab === 'overview' && stats && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="card-surface space-y-2 border-t-[3px] border-t-[#163052] p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#475569]">Open Reports</span>
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#E4E1D8] bg-[#F2F0EA] text-[#163052]">
                      <ShieldAlert className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </div>
                  </div>
                  <div className="font-mono text-2xl font-bold tabular-nums text-[#18181B]">
                    {openReports.length}
                  </div>
                  <div className="font-mono text-[11px] tabular-nums text-[#475569]">
                    {reports.length} total logged
                  </div>
                </div>

                <div className="card-surface space-y-2 border-t-[3px] border-t-[#B91C1C] p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#B91C1C]">High Urgency</span>
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]">
                      <AlertTriangle
                        className="h-3.5 w-3.5"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </div>
                  </div>
                  <div className="font-mono text-2xl font-bold tabular-nums text-[#B91C1C]">
                    {stats.highUrgencyOpenCount}
                  </div>
                  <div className="text-xs text-[#475569]">Immediate anti-ragging triage</div>
                </div>

                <div className="card-surface space-y-2 border-t-[3px] border-t-[#163052] p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#475569]">Active Suspensions</span>
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#E4E1D8] bg-[#F2F0EA] text-[#163052]">
                      <Ban className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </div>
                  </div>
                  <div className="font-mono text-2xl font-bold tabular-nums text-[#18181B]">
                    {activeSuspensionsCount}
                  </div>
                  <div className="font-mono text-[11px] tabular-nums text-[#475569]">
                    2-month ban · {stats.wrongOtpFlagsCount} OTP flags
                  </div>
                </div>

                <div className="card-surface space-y-2 border-t-[3px] border-t-[#15803D] p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#15803D]">Verified Handovers</span>
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]">
                      <FileCheck2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </div>
                  </div>
                  <div className="font-mono text-2xl font-bold tabular-nums text-[#15803D]">
                    {stats.totalReused}
                  </div>
                  <div className="font-mono text-[11px] tabular-nums text-[#475569]">
                    {stats.itemsSold} sold · {stats.itemsDonated} donated (
                    {formatCurrency(stats.moneySaved)} saved)
                  </div>
                </div>
              </div>

              <div className="card-surface space-y-3.5 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldAlert
                      className="h-4 w-4 text-[#B91C1C]"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <h2 className="font-serif text-base font-semibold text-[#18181B]">
                      Priority Reports Queue
                    </h2>
                  </div>
                  <Button variant="secondary" size="sm" onClick={() => handleSelectTab('reports')}>
                    Review All Reports ({reports.length})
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
                    {openReports.slice(0, 3).map((rep) => (
                      <div
                        key={rep.id}
                        className={`rounded-lg border border-l-[3px] border-[#E4E1D8] ${
                          rep.urgency === 'High' ? 'border-l-[#B91C1C]' : 'border-l-[#92400E]'
                        } flex flex-wrap items-center justify-between gap-3 bg-[#F2F0EA] p-3.5`}
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge status={rep.urgency} />
                            <span className="text-sm font-semibold text-[#18181B]">
                              {rep.reportedUserName}{' '}
                              <span className="font-mono text-xs text-[#475569]">
                                ({rep.reportedRegId})
                              </span>
                            </span>
                          </div>
                          <p className="text-xs text-[#475569]">{rep.reason}</p>
                        </div>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => navigate(`/admin/cases/${rep.id}`)}
                        >
                          Open Case File
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <section className="card-surface overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCD9D0] px-5 py-3.5">
                  <div className="flex items-center gap-2">
                    <Scale
                      className="h-4 w-4 text-[#163052]"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <h2 className="font-serif text-base font-semibold text-[#18181B]">
                      Governance &amp; Enforcement Audit Log
                    </h2>
                  </div>
                  <span className="font-mono text-[11px] font-semibold tabular-nums text-[#475569]">
                    {auditEvents.length} RECORDED EVENTS
                  </span>
                </div>

                {auditEvents.length === 0 ? (
                  <div className="p-6 text-center text-xs text-[#475569]">
                    No disciplinary or system audit events logged yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#DCD9D0] bg-[#F2F0EA] font-mono text-[10px] uppercase tracking-wider text-[#475569]">
                          <th className="px-4 py-2.5 font-semibold">Timestamp</th>
                          <th className="px-4 py-2.5 font-semibold">Event</th>
                          <th className="px-4 py-2.5 font-semibold">Actor / Target</th>
                          <th className="px-4 py-2.5 font-semibold">Context</th>
                          <th className="px-4 py-2.5 font-semibold">Audit / Faculty Note</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E4E1D8]">
                        {auditEvents.map((ev) => {
                          const tone =
                            ev.eventType.includes('SUSPENDED') ||
                            ev.eventType.includes('NEED_HELP') ||
                            ev.eventType.includes('STRIKE')
                              ? 'danger'
                              : ev.eventType.includes('TIMEOUT') ||
                                  ev.eventType.includes('REPORT_FILED')
                                ? 'amber'
                                : ev.eventType.includes('RESOLVED') ||
                                    ev.eventType.includes('COMPLETED')
                                  ? 'emerald'
                                  : 'neutral';
                          return (
                            <tr key={ev.id} className="hover:bg-[#F7F6F2]">
                              <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] tabular-nums text-[#475569]">
                                {formatDateTime(ev.createdAt)}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3">
                                <span
                                  className={`inline-flex rounded border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                                    tone === 'danger'
                                      ? 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
                                      : tone === 'amber'
                                        ? 'border-[#FDE68A] bg-[#FEFCE8] text-[#92400E]'
                                        : tone === 'emerald'
                                          ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                                          : 'border-[#DCD9D0] bg-[#F2F0EA] text-[#163052]'
                                  }`}
                                >
                                  {ev.eventType}
                                </span>
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] tabular-nums text-[#18181B]">
                                {ev.actorRegId || '-'}{' '}
                                {ev.targetRegId ? `-> ${ev.targetRegId}` : ''}
                              </td>
                              <td className="max-w-[200px] truncate px-4 py-3 text-[#475569]">
                                {ev.listingTitle || '-'}
                              </td>
                              <td className="max-w-sm px-4 py-3 text-[#18181B]">{ev.note}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}

          {effectiveTab === 'reports' && (
            <div className="space-y-4">
              <div className="card-surface inline-flex flex-wrap items-center gap-1.5 p-2">
                {[
                  { id: 'all', label: `All Reports (${reports.length})` },
                  { id: 'open', label: `Open (${openReports.length})` },
                  {
                    id: 'high',
                    label: `High Urgency (${reports.filter((r) => r.urgency === 'High').length})`,
                  },
                  {
                    id: 'resolved',
                    label: `Resolved (${reports.filter((r) => r.status === 'Resolved').length})`,
                  },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setReportFilter(f.id)}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold tabular-nums transition-colors duration-150 ${
                      reportFilter === f.id
                        ? 'bg-[#163052] text-white'
                        : 'text-[#475569] hover:bg-[#F2F0EA] hover:text-[#18181B]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {filteredReports.length === 0 ? (
                <EmptyState
                  icon={ShieldAlert}
                  title="No matching safety reports"
                  description="Switch filters or wait for student-submitted conduct reports."
                />
              ) : (
                filteredReports.map((rep) => {
                  const isSuspended = Boolean(rep.reportedUserSuspendedUntil);
                  return (
                    <div
                      key={rep.id}
                      className={`card-surface border-l-[3px] ${
                        rep.urgency === 'High' ? 'border-l-[#B91C1C]' : 'border-l-[#92400E]'
                      } space-y-3.5 p-5`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge status={rep.urgency} />
                            <Badge status={rep.status} />
                            {isSuspended && <Badge status="Suspended" />}
                            <span className="font-mono text-[11px] tabular-nums text-[#64748B]">
                              LOGGED {formatDateTime(rep.createdAt)}
                            </span>
                          </div>
                          <h3 className="font-serif text-lg font-semibold text-[#18181B]">
                            {rep.reason}
                          </h3>
                        </div>

                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => navigate(`/admin/cases/${rep.id}`)}
                        >
                          <FolderOpen
                            className="h-3.5 w-3.5"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          Open Case File
                        </Button>
                      </div>

                      <p className="card-stone p-3.5 text-sm leading-relaxed text-[#18181B]">
                        {rep.details}
                      </p>

                      <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
                        <div className="card-stone px-3 py-2">
                          <div className="text-[#475569]">Reported Student</div>
                          <div className="mt-0.5 font-semibold tabular-nums text-[#18181B]">
                            {rep.reportedUserName}{' '}
                            <span className="font-mono">({rep.reportedRegId})</span>
                          </div>
                          {rep.reportedHallTicket && (
                            <div className="font-mono text-[11px] tabular-nums text-[#475569]">
                              HT: {rep.reportedHallTicket}
                            </div>
                          )}
                        </div>
                        <div className="card-stone px-3 py-2">
                          <div className="text-[#475569]">Reporter Reg&apos;d ID</div>
                          <div className="mt-0.5 font-mono font-semibold tabular-nums text-[#18181B]">
                            {rep.reporterRegId}
                          </div>
                        </div>
                        <div className="card-stone px-3 py-2">
                          <div className="text-[#475569]">Related Listing</div>
                          <div className="mt-0.5 truncate font-semibold text-[#18181B]">
                            {rep.listingTitle}
                          </div>
                        </div>
                      </div>

                      {isSuspended && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2 font-mono text-xs font-semibold text-[#B91C1C]">
                          <span>2-MONTH SUSPENSION ACTIVE</span>
                          <span>AUTO-RESTORE ON {formatDate(rep.reportedUserSuspendedUntil)}</span>
                        </div>
                      )}

                      {rep.status === 'Open' ? (
                        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#DCD9D0] pt-3">
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={actionBusy}
                            onClick={() => {
                              setModalNote('');
                              setModalNoteError('');
                              setActionDialog({ type: 'resolve', reportId: rep.id });
                            }}
                          >
                            <CheckCircle2
                              className="h-3.5 w-3.5"
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                            Resolve
                          </Button>
                          {!isSuspended && (
                            <Button
                              variant="danger"
                              size="sm"
                              disabled={actionBusy}
                              onClick={() => {
                                setModalNote('');
                                setModalNoteError('');
                                setActionDialog({
                                  type: 'suspend',
                                  userId: rep.reportedUserId,
                                  regId: rep.reportedRegId,
                                  name: rep.reportedUserName,
                                  reportId: rep.id,
                                });
                              }}
                            >
                              <Ban className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                              2-Month Suspend
                            </Button>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-1 border-t border-[#DCD9D0] pt-2 text-xs">
                          <div className="font-mono text-[11px] tabular-nums text-[#475569]">
                            RESOLVED BY {rep.resolvedBy || 'ADMIN'} ·{' '}
                            {formatDateTime(rep.resolvedAt)}
                          </div>
                          {rep.resolutionNote && (
                            <div className="text-[#18181B]">
                              <strong>Faculty Note:</strong> {rep.resolutionNote}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {effectiveTab === 'flags' && (
            <div className="space-y-3">
              {flags.length === 0 ? (
                <EmptyState
                  icon={KeyRound}
                  title="No wrong-OTP flags"
                  description="Buyers who enter 3 wrong OTPs during handover are flagged here with a 7-day request block."
                />
              ) : (
                flags.map((flag) => (
                  <div
                    key={flag.id}
                    className="card-surface flex flex-wrap items-center justify-between gap-3 border-l-[3px] border-l-[#92400E] p-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge status="Medium" label="3 WRONG OTPS" />
                        <span className="text-sm font-semibold tabular-nums text-[#18181B]">
                          {flag.buyerName}{' '}
                          <span className="font-mono text-xs text-[#475569]">
                            ({flag.buyerRegId})
                          </span>
                        </span>
                      </div>
                      <p className="text-xs tabular-nums text-[#475569]">
                        Listing: <strong>{flag.listingTitle}</strong> · Flagged{' '}
                        <span className="font-mono">{formatDateTime(flag.flaggedAt)}</span>
                      </p>
                    </div>
                    <div className="rounded border border-[#FDE68A] bg-[#FEFCE8] px-3 py-1 font-mono text-[11px] font-semibold tabular-nums text-[#92400E]">
                      BLOCKED UNTIL {formatDate(flag.blockedUntil)}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {effectiveTab === 'roster' && (
            <div className="space-y-5">
              <form
                onSubmit={handleSubmitRosterCsv}
                className="card-surface space-y-4 border-t-[3px] border-t-[#163052] p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-serif text-lg font-semibold text-[#18181B]">
                      Upload Verified Student Roster CSV
                    </h2>
                    <p className="mt-0.5 text-xs text-[#475569]">
                      Columns: <code className="font-mono">Reg&apos;d ID,Gender,Year,Branch</code>.
                      Sign-up locks gender, academic year, and branch to this roster.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setRosterCsv(SAMPLE_ROSTER_CSV)}
                    >
                      Load Sample CSV
                    </Button>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#DCD9D0] bg-[#F2F0EA] px-3 py-1.5 text-xs font-semibold text-[#18181B] hover:bg-[#E7E4DC]">
                      <Upload
                        className="h-3.5 w-3.5 text-[#163052]"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span>Choose CSV File</span>
                      <input
                        type="file"
                        accept=".csv,text/csv"
                        onChange={handleUploadRosterFile}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>

                <TextAreaInput
                  id="admin-roster-csv"
                  label="Roster CSV Content"
                  rows={4}
                  className="font-mono text-xs"
                  placeholder={SAMPLE_ROSTER_CSV}
                  value={rosterCsv}
                  onChange={(e) => setRosterCsv(e.target.value)}
                />

                <div className="flex items-center justify-end">
                  <Button type="submit" variant="primary" size="sm" loading={actionBusy}>
                    Upload &amp; Sync Roster CSV
                  </Button>
                </div>
              </form>

              <section className="card-surface overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCD9D0] px-5 py-3.5">
                  <div>
                    <h3 className="font-serif text-base font-semibold text-[#18181B]">
                      Active NEC Roster ({filteredRoster.length} / {roster.length})
                    </h3>
                  </div>
                  <input
                    type="search"
                    aria-label="Filter roster"
                    placeholder="Filter by Reg'd ID, branch, year..."
                    value={rosterSearch}
                    onChange={(e) => setRosterSearch(e.target.value)}
                    className="rounded-lg border border-[#DCD9D0] bg-white px-3 py-1.5 text-xs text-[#18181B] placeholder:text-[#94A3B8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#163052]"
                  />
                </div>

                {filteredRoster.length === 0 ? (
                  <EmptyState
                    title="No roster entries matched"
                    description="Upload a CSV above or clear your search filter."
                  />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#DCD9D0] bg-[#F2F0EA] font-mono text-[10px] uppercase tracking-wider text-[#475569]">
                          <th className="px-4 py-2.5 font-semibold">Reg&apos;d ID</th>
                          <th className="px-4 py-2.5 font-semibold">Gender Portal</th>
                          <th className="px-4 py-2.5 font-semibold">Academic Year</th>
                          <th className="px-4 py-2.5 font-semibold">Branch</th>
                          <th className="px-4 py-2.5 font-semibold">Account Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E4E1D8]">
                        {filteredRoster.map((entry) => (
                          <tr key={entry.regId} className="hover:bg-[#F7F6F2]">
                            <td className="px-4 py-2.5 font-mono font-semibold tabular-nums text-[#18181B]">
                              {entry.regId}
                            </td>
                            <td className="px-4 py-2.5 text-[#475569]">{entry.gender}</td>
                            <td className="px-4 py-2.5 text-[#475569]">{entry.year} Year</td>
                            <td className="px-4 py-2.5 font-mono font-semibold text-[#163052]">
                              {entry.branch}
                            </td>
                            <td className="px-4 py-2.5">
                              {entry.registered ? (
                                <span className="inline-flex rounded border border-[#BBF7D0] bg-[#F0FDF4] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#15803D]">
                                  REGISTERED ({entry.studentName})
                                </span>
                              ) : (
                                <span className="inline-flex rounded border border-[#E4E1D8] bg-[#F2F0EA] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#475569]">
                                  PENDING SIGN-UP
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}
        </>
      )}

      <FacultyActionModal
        dialog={actionDialog}
        note={modalNote}
        noteError={modalNoteError}
        busy={actionBusy}
        onNoteChange={(val) => {
          setModalNote(val);
          if (modalNoteError) setModalNoteError('');
        }}
        onConfirm={handleModalConfirm}
        onCancel={() => {
          setActionDialog(null);
          setModalNote('');
          setModalNoteError('');
        }}
      />
    </AdminShell>
  );
}
