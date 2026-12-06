import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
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
} from 'lucide-react';
import { ADMIN_DEMO_PIN } from '../../lib/constants';
import { formatCurrency, formatDate, formatDateTime } from '../../lib/format';
import * as services from '../../services';
import { useApp } from '../../state/AppContext';
import { AdminShell } from '../components/AdminShell';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState, ErrorState, LoadingState } from '../components/EmptyState';
import { TextInput } from '../components/FormField';
import { ToastBanner } from '../components/ToastBanner';

export function AdminPortalScreen() {
  const { resetDemoData, refreshSession } = useApp();

  const [unlocked, setUnlocked] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [activeTab, setActiveTab] = useState('overview');
  const [reportFilter, setReportFilter] = useState('all');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [stats, setStats] = useState(null);
  const [reports, setReports] = useState([]);
  const [flags, setFlags] = useState([]);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const [suspendDialog, setSuspendDialog] = useState(null);
  const [actionBusy, setActionBusy] = useState(false);

  const loadDashboard = async () => {
    setLoading(true);
    setError('');
    const [statsRes, reportsRes, flagsRes] = await Promise.all([
      services.getStats(),
      services.getReports({ adminVerified: true }),
      services.getWrongOtpFlags({ adminVerified: true }),
    ]);
    setLoading(false);

    if (!statsRes.ok || !reportsRes.ok || !flagsRes.ok) {
      setError(
        statsRes.error || reportsRes.error || flagsRes.error || 'Failed to load admin data.'
      );
      return;
    }

    setStats(statsRes.data.stats);
    setReports(reportsRes.data.reports);
    setFlags(flagsRes.data.flags);
  };

  useEffect(() => {
    const check = async () => {
      const res = await services.getAdminSession();
      const isUnlocked = Boolean(res.ok && res.data.unlocked);
      setUnlocked(isUnlocked);
      setCheckingAuth(false);
      if (isUnlocked) {
        await loadDashboard();
      }
    };
    check();
  }, []);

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
  };

  const handleLock = async () => {
    await services.lockAdminSession();
    setUnlocked(false);
  };

  const handleResolveReport = async (reportId) => {
    setActionBusy(true);
    setFeedback({ type: '', message: '' });
    const res = await services.resolveReport({ adminVerified: true, reportId });
    setActionBusy(false);
    if (!res.ok) {
      setFeedback({ type: 'error', message: res.error });
      return;
    }
    setFeedback({ type: 'success', message: 'Report marked as Resolved.' });
    await loadDashboard();
  };

  const handleConfirmSuspend = async () => {
    if (!suspendDialog) return;
    setActionBusy(true);
    const res = await services.suspendUser({
      adminVerified: true,
      userId: suspendDialog.userId,
      reportId: suspendDialog.reportId,
    });
    setActionBusy(false);
    setSuspendDialog(null);

    if (!res.ok) {
      setFeedback({ type: 'error', message: res.error });
      return;
    }

    setFeedback({
      type: 'success',
      message: `${suspendDialog.name} (${suspendDialog.regId}) suspended for 2 months. Auto-restoration scheduled for ${formatDate(
        res.data.suspendedUntil
      )}. Active listings removed and queues unlocked.`,
    });
    await Promise.all([loadDashboard(), refreshSession()]);
  };

  const handleResetDemo = async () => {
    await resetDemoData();
    setFeedback({
      type: 'success',
      message: 'Sample campus dataset restored across Student and Admin portals.',
    });
    await loadDashboard();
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
              to review conduct reports, enforce 2-month suspensions with auto-restoration dates,
              and inspect campus reuse audit logs.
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

  const auditRows = [
    ...reports.map((rep) => ({
      id: `aud_rep_${rep.id}`,
      timestamp: rep.resolvedAt || rep.createdAt,
      eventType: rep.reportedUserSuspendedUntil
        ? '2-Month Suspension'
        : rep.status === 'Resolved'
          ? 'Report Resolved'
          : `${rep.urgency} Safety Report`,
      student: `${rep.reportedUserName} (${rep.reportedRegId})`,
      context: `${rep.listingTitle} · ${rep.reason}`,
      outcome: rep.reportedUserSuspendedUntil
        ? `Auto-restore ${formatDate(rep.reportedUserSuspendedUntil)}`
        : rep.status === 'Resolved'
          ? rep.resolvedBy || 'Faculty Admin'
          : 'Pending Review',
      tone: rep.reportedUserSuspendedUntil ? 'danger' : rep.status === 'Open' ? 'amber' : 'emerald',
    })),
    ...flags.map((flag) => ({
      id: `aud_flag_${flag.id}`,
      timestamp: flag.flaggedAt,
      eventType: '3 Wrong-OTP Flag',
      student: `${flag.buyerName} (${flag.buyerRegId})`,
      context: flag.listingTitle,
      outcome: `7-day request block until ${formatDate(flag.blockedUntil)}`,
      tone: 'amber',
    })),
  ].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  return (
    <AdminShell
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      openReportCount={openReports.length}
      flagCount={flags.length}
      onResetDemo={handleResetDemo}
      onLockAdmin={handleLock}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1F3A5C] bg-[#0F223A] p-5 text-white">
        <div className="space-y-1">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#B6C7DC]">
            NARAYANA ENGINEERING COLLEGE (NEC), NELLORE · ANTI-RAGGING &amp; DISCIPLINARY CONSOLE
          </div>
          <h1 className="font-serif text-2xl font-semibold text-white sm:text-3xl">
            {activeTab === 'overview'
              ? 'Governance Overview & Audit Log'
              : activeTab === 'reports'
                ? 'Anti-Ragging & Conduct Reports'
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

      {loading ? (
        <LoadingState message="Loading governance metrics and reports..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadDashboard} />
      ) : (
        <>
          {activeTab === 'overview' && stats && (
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
                  <Button variant="secondary" size="sm" onClick={() => setActiveTab('reports')}>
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
                          onClick={() => setActiveTab('reports')}
                        >
                          Inspect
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
                    {auditRows.length} RECORDED EVENTS
                  </span>
                </div>

                {auditRows.length === 0 ? (
                  <div className="p-6 text-center text-xs text-[#475569]">
                    No disciplinary or OTP enforcement records logged yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#DCD9D0] bg-[#F2F0EA] font-mono text-[10px] uppercase tracking-wider text-[#475569]">
                          <th className="px-4 py-2.5 font-semibold">Timestamp</th>
                          <th className="px-4 py-2.5 font-semibold">Event</th>
                          <th className="px-4 py-2.5 font-semibold">Student (Reg&apos;d ID)</th>
                          <th className="px-4 py-2.5 font-semibold">Context</th>
                          <th className="px-4 py-2.5 font-semibold">Status / Auto-Restore</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E4E1D8]">
                        {auditRows.map((row) => (
                          <tr key={row.id} className="hover:bg-[#F7F6F2]">
                            <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] tabular-nums text-[#475569]">
                              {formatDateTime(row.timestamp)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3">
                              <span
                                className={`inline-flex rounded border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                                  row.tone === 'danger'
                                    ? 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
                                    : row.tone === 'amber'
                                      ? 'border-[#FDE68A] bg-[#FEFCE8] text-[#92400E]'
                                      : 'border-[#BBF7D0] bg-[#ECFDF5] text-[#15803D]'
                                }`}
                              >
                                {row.eventType}
                              </span>
                            </td>
                            <td className="px-4 py-3 font-medium tabular-nums text-[#18181B]">
                              {row.student}
                            </td>
                            <td className="max-w-xs truncate px-4 py-3 text-[#475569]">
                              {row.context}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] font-semibold tabular-nums text-[#18181B]">
                              {row.outcome}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <div className="card-stone flex flex-wrap items-center justify-between gap-2 p-4 text-xs text-[#475569]">
                <span>
                  <strong className="text-[#18181B]">Campus Policy:</strong> Suspensions run 2
                  months with automatic account restoration on expiry.
                </span>
                <span className="font-mono font-semibold tabular-nums text-[#163052]">
                  {stats.activeListings} ACTIVE LISTINGS · {stats.totalUsers} VERIFIED USERS
                </span>
              </div>
            </div>
          )}

          {activeTab === 'reports' && (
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
                            onClick={() => handleResolveReport(rep.id)}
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
                              onClick={() =>
                                setSuspendDialog({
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
                      ) : (
                        <div className="border-t border-[#DCD9D0] pt-2 font-mono text-[11px] tabular-nums text-[#475569]">
                          RESOLVED BY {rep.resolvedBy || 'ADMIN'} · {formatDateTime(rep.resolvedAt)}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {activeTab === 'flags' && (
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
        </>
      )}

      <ConfirmDialog
        open={Boolean(suspendDialog)}
        title="Suspend Student Account for 2 Months?"
        description={
          suspendDialog
            ? `This will block ${suspendDialog.name} (${suspendDialog.regId}) from logging in or signing up for 2 months (with automatic restoration after expiry), remove their active listings, drop their queue spots, and unlock any affected buyers.`
            : ''
        }
        confirmLabel="Suspend for 2 Months"
        variant="danger"
        loading={actionBusy}
        onConfirm={handleConfirmSuspend}
        onCancel={() => setSuspendDialog(null)}
      />
    </AdminShell>
  );
}
