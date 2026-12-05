import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  ShieldAlert,
  Leaf,
  KeyRound,
  Ban,
  CheckCircle2,
  ArrowLeft,
  ShoppingBag,
  Gift,
  IndianRupee,
} from 'lucide-react';
import { ADMIN_DEMO_PIN } from '../../lib/constants';
import { formatCurrency, formatDate, formatDateTime } from '../../lib/format';
import * as services from '../../services';
import { useApp } from '../../state/AppContext';
import { AdminShell } from '../components/AdminShell';
import { BrandEmblem } from '../components/BrandLogo';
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
      setError(statsRes.error || reportsRes.error || flagsRes.error || 'Failed to load admin data.');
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
      message: `${suspendDialog.name} (${suspendDialog.regId}) suspended for 2 months until ${formatDate(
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
      <div className="min-h-screen bg-[#EEF3F8] flex items-center justify-center p-4">
        <LoadingState message="Checking Admin session..." />
      </div>
    );
  }

  if (!unlocked) {
    return (
      <div className="min-h-screen bg-[#EEF3F8] flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md space-y-4">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F766E] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to Student Portal
          </Link>

          <div className="card-surface border-t-4 border-t-[#D97706] p-6 space-y-5">
            <div className="flex items-center gap-3">
              <BrandEmblem size={42} />
              <div>
                <h1 className="text-lg font-bold text-[#0F172A]">
                  Faculty / Anti-Ragging Admin Portal
                </h1>
                <p className="text-xs text-[#64748B]">Prototype Only · Shared Campus Store</p>
              </div>
            </div>

            <div className="rounded-lg border border-[#FCD34D] bg-[#FEF3C7] p-3.5 text-xs text-[#92400E] leading-relaxed">
              <strong>Prototype Only:</strong> Enter Demo Admin PIN{' '}
              <code className="bg-white px-1.5 py-0.5 rounded border border-[#FCD34D] font-mono font-bold">
                {ADMIN_DEMO_PIN}
              </code>{' '}
              to review reports, enforce 2-month suspensions, and monitor SDG 12 reuse metrics.
            </div>

            <form onSubmit={handleUnlock} className="space-y-4">
              <TextInput
                id="admin-pin"
                label="Admin Access PIN"
                type="password"
                inputMode="numeric"
                required
                placeholder={`Enter ${ADMIN_DEMO_PIN}`}
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                error={pinError}
              />
              <Button type="submit" size="lg" fullWidth>
                Unlock Admin Dashboard
              </Button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  const openReports = reports.filter((r) => r.status === 'Open');

  return (
    <AdminShell
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      openReportCount={openReports.length}
      flagCount={flags.length}
      onResetDemo={handleResetDemo}
      onLockAdmin={handleLock}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A]">
            {activeTab === 'overview'
              ? 'Campus Reuse & Safety Overview'
              : activeTab === 'reports'
              ? 'Anti-Ragging & Conduct Reports'
              : 'Wrong-OTP Handover Flags'}
          </h1>
          <p className="text-sm text-[#475569]">
            Narayana Engineering College (NEC), Nellore · Faculty Safety Console
          </p>
        </div>
        <span className="px-3 py-1 rounded-md border border-[#FCD34D] bg-[#FEF3C7] text-xs font-bold text-[#92400E]">
          Prototype Only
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
        <LoadingState message="Loading admin metrics and reports..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadDashboard} />
      ) : (
        <>
          {activeTab === 'overview' && stats && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="card-surface p-4 space-y-2 border-t-4 border-t-[#0F766E]">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#0F766E]">Items Sold</span>
                    <div className="w-7 h-7 rounded bg-[#F0FDFA] text-[#0F766E] flex items-center justify-center">
                      <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                    </div>
                  </div>
                  <div className="text-2xl font-bold text-[#0F172A] tabular-nums">
                    {stats.itemsSold}
                  </div>
                  <div className="text-xs text-[#475569]">Verified OTP student sales</div>
                </div>

                <div className="card-surface p-4 space-y-2 border-t-4 border-t-[#059669]">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#047857]">Items Donated</span>
                    <div className="w-7 h-7 rounded bg-[#ECFDF5] text-[#059669] flex items-center justify-center">
                      <Gift className="w-3.5 h-3.5" aria-hidden="true" />
                    </div>
                  </div>
                  <div className="text-2xl font-bold text-[#047857] tabular-nums">
                    {stats.itemsDonated}
                  </div>
                  <div className="text-xs text-[#475569]">Zero-rupee Donation Box</div>
                </div>

                <div className="card-surface p-4 space-y-2 border-t-4 border-t-[#D97706]">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#B45309]">
                      Money Saved (SDG 12)
                    </span>
                    <div className="w-7 h-7 rounded bg-[#FEF3C7] text-[#B45309] flex items-center justify-center">
                      <IndianRupee className="w-3.5 h-3.5" aria-hidden="true" />
                    </div>
                  </div>
                  <div className="text-2xl font-bold text-[#0F172A] tabular-nums">
                    {formatCurrency(stats.moneySaved)}
                  </div>
                  <div className="text-xs text-[#475569]">Original Price / baseline</div>
                </div>

                <div className="card-surface p-4 space-y-2 border-t-4 border-t-[#DC2626]">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#DC2626]">Open Safety Reports</span>
                    <div className="w-7 h-7 rounded bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center">
                      <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                    </div>
                  </div>
                  <div className="text-2xl font-bold text-[#DC2626] tabular-nums">
                    {stats.openReportsCount}
                  </div>
                  <div className="text-xs text-[#475569] tabular-nums">
                    {stats.highUrgencyOpenCount} High urgency · {stats.wrongOtpFlagsCount} OTP flags
                  </div>
                </div>
              </div>

              <div className="card-surface p-5 space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-[#DC2626]" aria-hidden="true" />
                    <h2 className="text-sm font-bold text-[#0F172A]">
                      Priority Reports Queue
                    </h2>
                  </div>
                  <Button variant="secondary" size="sm" onClick={() => setActiveTab('reports')}>
                    Review All Reports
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
                        className={`rounded-lg border border-[#DCE4EE] border-l-4 ${
                          rep.urgency === 'High' ? 'border-l-[#DC2626]' : 'border-l-[#D97706]'
                        } bg-[#F8FAFC] p-3.5 flex flex-wrap items-center justify-between gap-3`}
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <Badge status={rep.urgency} />
                            <span className="text-sm font-bold text-[#0F172A]">
                              {rep.reportedUserName} ({rep.reportedRegId})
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

              <div className="card-surface border-l-4 border-l-[#059669] p-5 flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-[#059669] flex items-center justify-center shrink-0">
                  <Leaf className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="text-xs text-[#475569] space-y-1 leading-relaxed">
                  <p className="font-bold text-[#0F172A]">
                    UN SDG 12 Responsible Consumption &amp; Anti-Ragging Policy
                  </p>
                  <p className="tabular-nums">
                    {stats.activeListings} active gear listings across {stats.totalUsers} registered
                    student accounts. Suspending an account enforces a 2-month ban, removes active
                    listings, drops queue spots, and unlocks affected buyers automatically.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'reports' && (
            <div className="space-y-3.5">
              {reports.length === 0 ? (
                <EmptyState
                  icon={ShieldAlert}
                  title="No safety reports logged"
                  description="Student reports submitted from orders or queues appear here with AI urgency tags."
                />
              ) : (
                reports.map((rep) => {
                  const isSuspended = Boolean(rep.reportedUserSuspendedUntil);
                  return (
                    <div
                      key={rep.id}
                      className={`card-surface border-l-4 ${
                        rep.urgency === 'High' ? 'border-l-[#DC2626]' : 'border-l-[#D97706]'
                      } p-5 space-y-3.5`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge status={rep.urgency} />
                            <Badge status={rep.status} />
                            {isSuspended && <Badge status="Suspended" />}
                            <span className="text-xs text-[#64748B] tabular-nums">
                              Logged {formatDateTime(rep.createdAt)}
                            </span>
                          </div>
                          <h3 className="text-base font-bold text-[#0F172A]">{rep.reason}</h3>
                        </div>
                      </div>

                      <p className="text-sm text-[#0F172A] bg-[#F8FAFC] border border-[#DCE4EE] rounded-lg p-3.5 leading-relaxed">
                        {rep.details}
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                        <div className="rounded-md bg-[#F8FAFC] border border-[#DCE4EE] px-3 py-2">
                          <div className="text-[#64748B]">Reported Student</div>
                          <div className="font-bold text-[#0F172A] mt-0.5 tabular-nums">
                            {rep.reportedUserName} ({rep.reportedRegId})
                          </div>
                          {rep.reportedHallTicket && (
                            <div className="text-[11px] text-[#475569] tabular-nums">
                              HT: {rep.reportedHallTicket}
                            </div>
                          )}
                        </div>
                        <div className="rounded-md bg-[#F8FAFC] border border-[#DCE4EE] px-3 py-2">
                          <div className="text-[#64748B]">Reporter Reg&apos;d ID</div>
                          <div className="font-bold text-[#0F172A] mt-0.5 tabular-nums">
                            {rep.reporterRegId}
                          </div>
                        </div>
                        <div className="rounded-md bg-[#F8FAFC] border border-[#DCE4EE] px-3 py-2">
                          <div className="text-[#64748B]">Related Listing</div>
                          <div className="font-bold text-[#0F172A] mt-0.5 truncate">
                            {rep.listingTitle}
                          </div>
                        </div>
                      </div>

                      {isSuspended && (
                        <p className="text-xs font-bold text-[#DC2626]">
                          Account currently suspended until {formatDate(rep.reportedUserSuspendedUntil)}.
                        </p>
                      )}

                      {rep.status === 'Open' ? (
                        <div className="pt-3 border-t border-[#E2E8F0] flex flex-wrap items-center justify-end gap-2">
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={actionBusy}
                            onClick={() => handleResolveReport(rep.id)}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Mark Resolved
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
                              <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                              Suspend Account (2 Months)
                            </Button>
                          )}
                        </div>
                      ) : (
                        <div className="pt-2 border-t border-[#E2E8F0] text-xs text-[#64748B] tabular-nums">
                          Resolved by {rep.resolvedBy || 'Admin'} on {formatDateTime(rep.resolvedAt)}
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
                    className="card-surface border-l-4 border-l-[#D97706] p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge status="Medium" label="3 Wrong OTPs" />
                        <span className="text-sm font-bold text-[#0F172A] tabular-nums">
                          {flag.buyerName} ({flag.buyerRegId})
                        </span>
                      </div>
                      <p className="text-xs text-[#475569] tabular-nums">
                        Listing: <strong>{flag.listingTitle}</strong> · Flagged{' '}
                        {formatDateTime(flag.flaggedAt)}
                      </p>
                    </div>
                    <div className="text-xs font-bold text-[#92400E] bg-[#FEF3C7] border border-[#FCD34D] px-3 py-1 rounded-md tabular-nums">
                      Requests blocked until {formatDate(flag.blockedUntil)}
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
            ? `This will block ${suspendDialog.name} (${suspendDialog.regId}) from logging in or signing up for 2 months, remove their active listings, drop their queue spots, and unlock any affected buyers.`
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
