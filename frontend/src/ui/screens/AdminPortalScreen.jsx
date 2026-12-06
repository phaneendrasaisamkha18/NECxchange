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
import { DraftingBackdrop } from '../components/sketches/DraftingBackdrop';

const SAMPLE_ROSTER_CSV = `RegId,Gender,Year,Branch
24NEC0000593,Female,1st,CSE
23NEC0000602,Male,2nd,Mechanical`;

function FacultyActionModal({ dialog, note, noteError, busy, onNoteChange, onConfirm, onCancel }) {
  if (!dialog) return null;
  const isSuspend = dialog.type === 'suspend';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="faculty-action-title"
    >
      <div className="w-full max-w-md space-y-4 rounded-lg border border-rule-strong bg-white p-6 shadow-card">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="faculty-action-title" className="font-serif text-xl font-semibold text-ink">
              {isSuspend ? 'Suspend Student Account (2 Months)?' : 'Resolve Conduct Report?'}
            </h2>
            <p className="mt-0.5 text-sm text-slate">
              {isSuspend
                ? `Blocks ${dialog.name} (${dialog.regId}) for 2 months with automatic restoration, clears active listings, and unlocks queues.`
                : `Mark report ${dialog.reportId} resolved and archive your written review note.`}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close modal"
            className="rounded p-1 text-slate hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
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

        <div className="flex items-center justify-end gap-2 border-t border-hairline pt-4">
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
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-teal hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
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

      <section className="space-y-4 border-b border-rule-strong pb-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="font-mono text-xs font-medium text-slate">
              CASE FILE {report.id.toUpperCase()} · FILED {formatDateTime(report.createdAt)}
            </div>
            <h2 className="font-serif text-xl font-semibold text-ink sm:text-2xl">
              {report.reason}
            </h2>
          </div>
          <span className="font-mono text-xs font-medium text-navy">
            Listing: {report.listingTitle}
          </span>
        </div>

        <p className="border-l-2 border-rule-strong pl-4 text-base text-ink">{report.details}</p>

        <dl className="grid grid-cols-1 divide-y divide-hairline border-y border-hairline text-sm sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="py-3 sm:pr-4">
            <dt className="font-mono text-xs uppercase tracking-[0.08em] text-slate">
              Reported Student
            </dt>
            <dd className="mt-1 font-medium text-ink">
              {report.reportedUserName} <span className="font-mono">({report.reportedRegId})</span>
            </dd>
            {report.reportedHallTicket && (
              <div className="font-mono text-xs text-slate">HT: {report.reportedHallTicket}</div>
            )}
            {reportedUser && (
              <div className="font-mono text-xs text-slate">
                {reportedUser.year} Yr {reportedUser.branch} · {reportedUser.gender} Portal
              </div>
            )}
          </div>

          <div className="py-3 sm:px-4">
            <dt className="font-mono text-xs uppercase tracking-[0.08em] text-slate">
              Reporter Reg&apos;d ID
            </dt>
            <dd className="mt-1 font-mono font-medium text-ink">{report.reporterRegId}</dd>
          </div>

          <div className="py-3 sm:pl-4">
            <dt className="font-mono text-xs uppercase tracking-[0.08em] text-slate">
              Account Standing
            </dt>
            <dd className="mt-1 font-mono font-medium text-ink">
              {isSuspended
                ? `SUSPENDED UNTIL ${formatDate(report.reportedUserSuspendedUntil)}`
                : 'ACTIVE STANDING'}
            </dd>
          </div>
        </dl>
      </section>

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-7">
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-navy" strokeWidth={1.75} aria-hidden="true" />
              <h3 className="font-serif text-lg font-semibold text-ink">Urgency Reason Codes</h3>
            </div>
            {!report.urgencyReasons || report.urgencyReasons.length === 0 ? (
              <p className="text-sm text-slate">
                Classified as {report.urgency} urgency by default triage rule.
              </p>
            ) : (
              <div className="divide-y divide-hairline border-y border-hairline">
                {report.urgencyReasons.map((reasonItem, idx) => (
                  <div
                    key={`${reasonItem.code}-${idx}`}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                  >
                    <div className="space-y-0.5">
                      <span className="font-mono text-xs font-medium text-navy">
                        {reasonItem.code}
                      </span>
                      <p className="text-slate">{reasonItem.rule}</p>
                    </div>
                    <Badge status={reasonItem.severity || report.urgency} />
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-hairline pb-2">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-navy" strokeWidth={1.75} aria-hidden="true" />
                <h3 className="font-serif text-lg font-semibold text-ink">
                  Order, Queue &amp; OTP Timeline
                </h3>
              </div>
              <span className="font-mono text-xs font-medium text-slate">
                {timeline.length} EVENTS
              </span>
            </div>
            {timeline.length === 0 ? (
              <p className="text-sm text-slate">No timeline events recorded for this order yet.</p>
            ) : (
              <ol className="relative ml-2 space-y-5 border-l-2 border-rule-strong pl-6">
                {timeline.map((ev) => (
                  <li
                    key={ev.id}
                    className="relative flex items-start justify-between gap-3 text-sm"
                  >
                    <span
                      className="absolute -left-[31px] top-1.5 h-3 w-3 rounded-full border-2 border-vellum bg-navy"
                      aria-hidden="true"
                    />
                    <div className="min-w-0 space-y-0.5">
                      <div className="font-mono text-xs font-medium uppercase text-navy">
                        {ev.eventType}
                      </div>
                      <p className="text-ink">{ev.note}</p>
                      <div className="font-mono text-xs text-slate-muted">
                        Actor: {ev.actorRegId || '-'} {ev.targetRegId ? `-> ${ev.targetRegId}` : ''}
                      </div>
                    </div>
                    <span className="whitespace-nowrap font-mono text-xs text-slate">
                      {formatDateTime(ev.createdAt)}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="space-y-3">
            <h3 className="font-serif text-lg font-semibold text-ink">
              Prior Reports &amp; Wrong-OTP Flags ({report.reportedRegId})
            </h3>
            {priorReports.length === 0 && priorFlags.length === 0 ? (
              <p className="border-y border-hairline py-3 text-sm text-slate">
                No earlier conduct reports or wrong-OTP flags recorded for this student.
              </p>
            ) : (
              <div className="divide-y divide-hairline border-y border-hairline">
                {priorReports.map((pr) => (
                  <div key={pr.id} className="space-y-1 py-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-ink">{pr.reason}</span>
                      <div className="flex items-center gap-1.5">
                        <Badge status={pr.urgency} />
                        <Badge status={pr.status} />
                      </div>
                    </div>
                    <p className="text-slate">{pr.details}</p>
                    <div className="font-mono text-xs text-slate-muted">
                      Filed {formatDateTime(pr.createdAt)} · Listing: {pr.listingTitle}
                    </div>
                  </div>
                ))}
                {priorFlags.map((pf) => (
                  <div
                    key={pf.id}
                    className="flex flex-wrap items-center justify-between gap-2 border-l-2 border-amber py-3 pl-3 text-sm"
                  >
                    <div>
                      <div className="font-mono text-xs font-medium text-amber">
                        3 WRONG-OTP FLAG · {pf.listingTitle}
                      </div>
                      <div className="font-mono text-xs text-slate">
                        Flagged {formatDateTime(pf.flaggedAt)}
                      </div>
                    </div>
                    <span className="font-mono text-xs font-medium text-amber">
                      Blocked until {formatDate(pf.blockedUntil)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="space-y-8 lg:col-span-5">
          <section className="space-y-3 border-t border-rule-strong pt-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-serif text-lg font-semibold text-ink">
                Evidence Frozen at Filing
              </h3>
              {snapshot?.capturedAt && (
                <span className="font-mono text-xs text-slate">
                  {formatDateTime(snapshot.capturedAt)}
                </span>
              )}
            </div>

            {!snapshot ? (
              <p className="text-sm text-slate">No frozen snapshot captured for this report.</p>
            ) : (
              <div className="space-y-4 text-sm">
                <dl className="divide-y divide-hairline border-y border-hairline">
                  <div className="flex justify-between gap-2 py-2">
                    <dt className="text-slate">Listing Status</dt>
                    <dd className="font-mono font-medium text-ink">
                      {snapshot.listingStatus} ({snapshot.mode})
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2 py-2">
                    <dt className="text-slate">Price</dt>
                    <dd className="font-mono font-medium text-ink">
                      {snapshot.mode === 'Donate' ? 'Free (Rs. 0)' : formatCurrency(snapshot.price)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2 py-2">
                    <dt className="text-slate">Meet-up Spot</dt>
                    <dd className="font-mono font-medium text-ink">
                      {snapshot.meetUpSpot} ({snapshot.meetUpTime})
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2 py-2">
                    <dt className="text-slate">Seller / Locked Buyer</dt>
                    <dd className="font-mono font-medium text-ink">
                      {snapshot.sellerRegId} / {snapshot.lockedBuyerRegId || 'None'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2 py-2">
                    <dt className="text-slate">OTP State</dt>
                    <dd className="font-mono font-medium text-ink">
                      {snapshot.otpPending ? 'ACTIVE' : 'NONE'} · {snapshot.otpAttempts || 0}/3
                      attempts
                    </dd>
                  </div>
                </dl>

                <div className="space-y-1 border-b border-hairline pb-3">
                  <div className="font-mono text-xs font-medium uppercase text-slate">
                    Inspection Snapshot
                  </div>
                  <div className="text-ink">
                    Seller:{' '}
                    {snapshot.inspection?.seller?.confirmedAt
                      ? `Confirmed (${formatDateTime(snapshot.inspection.seller.confirmedAt)})`
                      : 'Pending'}
                  </div>
                  <div className="text-ink">
                    Buyer:{' '}
                    {snapshot.inspection?.buyer?.confirmedAt
                      ? `Confirmed (${formatDateTime(snapshot.inspection.buyer.confirmedAt)})`
                      : 'Pending'}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="font-mono text-xs font-medium uppercase text-slate">
                    Frozen Queue ({snapshot.queueSnapshot?.length || 0})
                  </div>
                  {!snapshot.queueSnapshot || snapshot.queueSnapshot.length === 0 ? (
                    <div className="text-slate">Queue empty at time of report.</div>
                  ) : (
                    <ul className="space-y-1 font-mono text-xs text-ink">
                      {snapshot.queueSnapshot.map((q) => (
                        <li key={q.id}>
                          #{q.position} {q.buyerName} ({q.buyerRegId}) — {q.status.toUpperCase()}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </section>

          <section className="card-surface space-y-4 p-6">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-navy" strokeWidth={1.75} aria-hidden="true" />
              <h3 className="font-serif text-lg font-semibold text-ink">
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
              <div className="space-y-1.5 border-l-2 border-emerald pl-3.5 text-sm">
                <div className="font-mono text-xs font-medium uppercase text-emerald">
                  RESOLVED BY {report.resolvedBy || 'FACULTY ADMIN'} ·{' '}
                  {formatDateTime(report.resolvedAt)}
                </div>
                <p className="text-ink">{report.resolutionNote || 'Resolved by Faculty Admin.'}</p>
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
      <div className="relative flex min-h-screen flex-col items-center justify-center p-4">
        <DraftingBackdrop variant="admin" />

        <div className="relative z-10 w-full max-w-md space-y-5">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-teal hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Back to Student Portal
          </Link>

          <div className="card-surface space-y-5 p-6">
            <div className="flex items-start gap-3 border-b border-hairline pb-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-navy text-white">
                <ShieldCheck className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              </div>
              <div>
                <h1 className="font-serif text-xl font-semibold text-ink">
                  Faculty / Anti-Ragging Admin Portal
                </h1>
                <div className="mt-1.5 h-[2px] w-12 bg-brass" aria-hidden="true" />
                <p className="mt-1.5 font-mono text-xs uppercase tracking-[0.08em] text-navy">
                  GOVERNANCE CONSOLE · PROTOTYPE ONLY
                </p>
              </div>
            </div>

            <p className="border-l-2 border-navy pl-3 text-sm text-slate">
              <strong className="font-semibold text-ink">Prototype PIN:</strong> Enter{' '}
              <code className="font-mono font-medium text-ink">{ADMIN_DEMO_PIN}</code> to review
              case files, enforce 2-month suspensions with mandatory notes, and manage the NEC
              Roster.
            </p>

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

  const pageHeading = reportId
    ? 'Faculty Case File'
    : effectiveTab === 'overview'
      ? 'Governance Overview & Audit Log'
      : effectiveTab === 'reports'
        ? 'Anti-Ragging & Conduct Reports'
        : effectiveTab === 'roster'
          ? 'NEC Student Roster Management'
          : 'Wrong-OTP Handover Flags';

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
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-rule-strong pb-4">
        <div className="space-y-1.5">
          <div className="font-mono text-xs font-medium uppercase tracking-[0.08em] text-slate">
            NARAYANA ENGINEERING COLLEGE (NEC), NELLORE · ANTI-RAGGING &amp; DISCIPLINARY CONSOLE
          </div>
          <div>
            <h1 className="font-serif text-2xl font-semibold text-ink sm:text-3xl">
              {pageHeading}
            </h1>
            <div className="mt-2 h-[2px] w-14 bg-brass" aria-hidden="true" />
          </div>
        </div>
        <span className="font-mono text-xs font-medium uppercase tracking-[0.08em] text-navy">
          FACULTY ADMIN · PROTOTYPE
        </span>
      </header>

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
            <div className="space-y-10">
              <div className="grid grid-cols-1 divide-y divide-hairline rounded-lg border border-hairline bg-white sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
                <div className="space-y-1 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs uppercase tracking-[0.08em] text-slate">
                      Open Reports
                    </span>
                    <ShieldAlert
                      className="h-4 w-4 text-navy"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </div>
                  <div className="font-mono text-3xl font-medium text-ink">
                    {openReports.length}
                  </div>
                  <div className="font-mono text-xs text-slate">{reports.length} total logged</div>
                </div>

                <div className="space-y-1 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs uppercase tracking-[0.08em] text-crimson">
                      High Urgency
                    </span>
                    <AlertTriangle
                      className="h-4 w-4 text-crimson"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </div>
                  <div className="font-mono text-3xl font-medium text-crimson">
                    {stats.highUrgencyOpenCount}
                  </div>
                  <div className="text-sm text-slate-muted">Immediate anti-ragging triage</div>
                </div>

                <div className="space-y-1 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs uppercase tracking-[0.08em] text-slate">
                      Active Suspensions
                    </span>
                    <Ban className="h-4 w-4 text-navy" strokeWidth={1.75} aria-hidden="true" />
                  </div>
                  <div className="font-mono text-3xl font-medium text-ink">
                    {activeSuspensionsCount}
                  </div>
                  <div className="font-mono text-xs text-slate">
                    2-month ban · {stats.wrongOtpFlagsCount} OTP flags
                  </div>
                </div>

                <div className="space-y-1 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs uppercase tracking-[0.08em] text-emerald">
                      Verified Handovers
                    </span>
                    <CheckCircle2
                      className="h-4 w-4 text-emerald"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </div>
                  <div className="font-mono text-3xl font-medium text-emerald">
                    {stats.totalReused}
                  </div>
                  <div className="font-mono text-xs text-slate">
                    {stats.itemsSold} sold · {stats.itemsDonated} donated (
                    {formatCurrency(stats.moneySaved)})
                  </div>
                </div>
              </div>

              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldAlert
                      className="h-4 w-4 text-crimson"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <h2 className="font-serif text-xl font-semibold text-ink">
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
                  <div className="divide-y divide-hairline border-y border-hairline">
                    {openReports.slice(0, 3).map((rep) => (
                      <div
                        key={rep.id}
                        className={`flex flex-wrap items-center justify-between gap-3 border-l-2 py-3.5 pl-4 ${
                          rep.urgency === 'High' ? 'border-l-crimson' : 'border-l-amber'
                        }`}
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge status={rep.urgency} />
                            <span className="text-base font-medium text-ink">
                              {rep.reportedUserName}{' '}
                              <span className="font-mono text-xs text-slate">
                                ({rep.reportedRegId})
                              </span>
                            </span>
                          </div>
                          <p className="text-sm text-slate">{rep.reason}</p>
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
              </section>

              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Scale className="h-4 w-4 text-navy" strokeWidth={1.75} aria-hidden="true" />
                    <h2 className="font-serif text-xl font-semibold text-ink">
                      Governance &amp; Enforcement Audit Log
                    </h2>
                  </div>
                  <span className="font-mono text-xs font-medium text-slate">
                    {auditEvents.length} RECORDED EVENTS
                  </span>
                </div>

                {auditEvents.length === 0 ? (
                  <div className="border-y border-hairline py-6 text-center text-sm text-slate">
                    No disciplinary or system audit events logged yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto border-b border-hairline">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead className="sticky top-0 bg-vellum">
                        <tr className="border-b-2 border-rule-strong font-mono text-xs uppercase tracking-[0.08em] text-ink-2">
                          <th className="py-3 pr-4 font-medium">Timestamp</th>
                          <th className="px-4 py-3 font-medium">Event</th>
                          <th className="px-4 py-3 font-medium">Actor / Target</th>
                          <th className="px-4 py-3 font-medium">Context</th>
                          <th className="py-3 pl-4 font-medium">Audit / Faculty Note</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-hairline">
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
                            <tr key={ev.id} className="hover:bg-paper">
                              <td className="whitespace-nowrap py-3 pr-4 font-mono text-xs text-slate">
                                {formatDateTime(ev.createdAt)}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3">
                                <span
                                  className={`inline-flex rounded border px-2 py-0.5 font-mono text-xs font-medium uppercase ${
                                    tone === 'danger'
                                      ? 'border-crimson bg-crimson-tint text-crimson'
                                      : tone === 'amber'
                                        ? 'border-amber bg-amber-tint text-amber'
                                        : tone === 'emerald'
                                          ? 'border-emerald bg-emerald-tint text-emerald'
                                          : 'border-slate-muted bg-paper text-navy'
                                  }`}
                                >
                                  {ev.eventType}
                                </span>
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-ink">
                                {ev.actorRegId || '-'}{' '}
                                {ev.targetRegId ? `-> ${ev.targetRegId}` : ''}
                              </td>
                              <td className="max-w-[200px] truncate px-4 py-3 text-slate">
                                {ev.listingTitle || '-'}
                              </td>
                              <td className="max-w-sm py-3 pl-4 text-ink">{ev.note}</td>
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
            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-6 border-b border-hairline">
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
                    className={`border-b-2 pb-2.5 text-sm font-medium transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal ${
                      reportFilter === f.id
                        ? 'border-teal text-ink'
                        : 'border-transparent text-slate hover:text-ink'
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
                <div className="divide-y divide-rule-strong border-b border-rule-strong">
                  {filteredReports.map((rep) => {
                    const isSuspended = Boolean(rep.reportedUserSuspendedUntil);
                    return (
                      <article
                        key={rep.id}
                        className={`space-y-4 border-l-2 py-6 pl-4 ${
                          rep.urgency === 'High' ? 'border-l-crimson' : 'border-l-amber'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge status={rep.urgency} />
                              <Badge status={rep.status} />
                              {isSuspended && <Badge status="Suspended" />}
                              <span className="font-mono text-xs text-slate">
                                LOGGED {formatDateTime(rep.createdAt)}
                              </span>
                            </div>
                            <h3 className="font-serif text-xl font-semibold text-ink">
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

                        <p className="text-base text-ink">{rep.details}</p>

                        <dl className="grid grid-cols-1 divide-y divide-hairline border-y border-hairline text-sm sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                          <div className="py-2.5 sm:pr-4">
                            <dt className="text-slate">Reported Student</dt>
                            <dd className="mt-0.5 font-medium text-ink">
                              {rep.reportedUserName}{' '}
                              <span className="font-mono text-xs">({rep.reportedRegId})</span>
                            </dd>
                            {rep.reportedHallTicket && (
                              <div className="font-mono text-xs text-slate">
                                HT: {rep.reportedHallTicket}
                              </div>
                            )}
                          </div>
                          <div className="py-2.5 sm:px-4">
                            <dt className="text-slate">Reporter Reg&apos;d ID</dt>
                            <dd className="mt-0.5 font-mono font-medium text-ink">
                              {rep.reporterRegId}
                            </dd>
                          </div>
                          <div className="py-2.5 sm:pl-4">
                            <dt className="text-slate">Related Listing</dt>
                            <dd className="mt-0.5 truncate font-medium text-ink">
                              {rep.listingTitle}
                            </dd>
                          </div>
                        </dl>

                        {isSuspended && (
                          <div className="flex flex-wrap items-center justify-between gap-2 border-l-2 border-crimson bg-crimson-tint px-3.5 py-2 font-mono text-xs font-medium text-crimson">
                            <span>2-MONTH SUSPENSION ACTIVE</span>
                            <span>
                              AUTO-RESTORE ON {formatDate(rep.reportedUserSuspendedUntil)}
                            </span>
                          </div>
                        )}

                        {rep.status === 'Open' ? (
                          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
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
                                <Ban
                                  className="h-3.5 w-3.5"
                                  strokeWidth={1.75}
                                  aria-hidden="true"
                                />
                                2-Month Suspend
                              </Button>
                            )}
                          </div>
                        ) : (
                          <div className="space-y-1 text-sm">
                            <div className="font-mono text-xs text-slate">
                              RESOLVED BY {rep.resolvedBy || 'ADMIN'} ·{' '}
                              {formatDateTime(rep.resolvedAt)}
                            </div>
                            {rep.resolutionNote && (
                              <div className="text-ink">
                                <strong className="font-semibold">Faculty Note:</strong>{' '}
                                {rep.resolutionNote}
                              </div>
                            )}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {effectiveTab === 'flags' && (
            <div className="space-y-4">
              {flags.length === 0 ? (
                <EmptyState
                  icon={KeyRound}
                  title="No wrong-OTP flags"
                  description="Buyers who enter 3 wrong OTPs during handover are flagged here with a 7-day request block."
                />
              ) : (
                <div className="divide-y divide-hairline border-y border-hairline">
                  {flags.map((flag) => (
                    <div
                      key={flag.id}
                      className="flex flex-wrap items-center justify-between gap-3 border-l-2 border-l-amber py-4 pl-4"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge status="Medium" label="3 WRONG OTPS" />
                          <span className="text-base font-medium text-ink">
                            {flag.buyerName}{' '}
                            <span className="font-mono text-xs text-slate">
                              ({flag.buyerRegId})
                            </span>
                          </span>
                        </div>
                        <p className="text-sm text-slate">
                          Listing: <strong className="text-ink">{flag.listingTitle}</strong> ·
                          Flagged{' '}
                          <span className="font-mono">{formatDateTime(flag.flaggedAt)}</span>
                        </p>
                      </div>
                      <span className="font-mono text-xs font-medium text-amber">
                        BLOCKED UNTIL {formatDate(flag.blockedUntil)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {effectiveTab === 'roster' && (
            <div className="space-y-8">
              <form onSubmit={handleSubmitRosterCsv} className="card-surface space-y-4 p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-serif text-xl font-semibold text-ink">
                      Upload Verified Student Roster CSV
                    </h2>
                    <p className="mt-0.5 text-sm text-slate">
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
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-muted bg-paper px-3 py-1.5 text-sm font-medium text-ink focus-within:ring-2 focus-within:ring-teal hover:border-navy hover:bg-vellum">
                      <Upload
                        className="h-3.5 w-3.5 text-navy"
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
                  className="font-mono text-sm"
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

              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-serif text-xl font-semibold text-ink">
                    Active NEC Roster ({filteredRoster.length} / {roster.length})
                  </h3>
                  <input
                    type="search"
                    aria-label="Filter roster"
                    placeholder="Filter by Reg'd ID, branch, year..."
                    value={rosterSearch}
                    onChange={(e) => setRosterSearch(e.target.value)}
                    className="rounded-lg border border-slate-muted bg-white px-3.5 py-2 text-sm text-ink placeholder:text-slate-muted focus:border-teal focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
                  />
                </div>

                {filteredRoster.length === 0 ? (
                  <EmptyState
                    title="No roster entries matched"
                    description="Upload a CSV above or clear your search filter."
                  />
                ) : (
                  <div className="overflow-x-auto border-b border-hairline">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead className="sticky top-0 bg-vellum">
                        <tr className="border-b-2 border-rule-strong font-mono text-xs uppercase tracking-[0.08em] text-ink-2">
                          <th className="py-3 pr-4 font-medium">Reg&apos;d ID</th>
                          <th className="px-4 py-3 font-medium">Gender Portal</th>
                          <th className="px-4 py-3 font-medium">Academic Year</th>
                          <th className="px-4 py-3 font-medium">Branch</th>
                          <th className="py-3 pl-4 font-medium">Account Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-hairline">
                        {filteredRoster.map((entry) => (
                          <tr key={entry.regId} className="hover:bg-paper">
                            <td className="py-3 pr-4 font-mono font-medium text-ink">
                              {entry.regId}
                            </td>
                            <td className="px-4 py-3 text-slate">{entry.gender}</td>
                            <td className="px-4 py-3 text-slate">{entry.year} Year</td>
                            <td className="px-4 py-3 font-mono font-medium text-navy">
                              {entry.branch}
                            </td>
                            <td className="py-3 pl-4">
                              {entry.registered ? (
                                <span className="inline-flex rounded border border-emerald bg-emerald-tint px-2 py-0.5 font-mono text-xs font-medium text-emerald">
                                  REGISTERED ({entry.studentName})
                                </span>
                              ) : (
                                <span className="inline-flex rounded border border-slate-muted bg-paper px-2 py-0.5 font-mono text-xs font-medium text-slate">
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
