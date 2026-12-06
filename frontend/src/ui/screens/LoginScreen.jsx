import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ShieldCheck,
  RotateCcw,
  ArrowRight,
  UserCheck,
  Info,
  LogIn,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { BrandLogo } from '../components/BrandLogo';
import { PortalTrustStrip } from '../components/PortalTrustStrip';
import { Button } from '../components/Button';
import { TextInput } from '../components/FormField';
import { ToastBanner } from '../components/ToastBanner';
import { Badge } from '../components/Badge';
import { formatDate, normalizeRegId } from '../../lib/format';

const DEMO_ROLE_HINTS = {
  usr_m_seller: 'Seller · Active OTP Handover',
  usr_m_buyer1: '1st Yr · Locked #1 (Has OTP)',
  usr_m_buyer2: '2nd Yr · Seller & Queue #2',
  usr_m_junior2: '1st Yr · History & Reports',
  usr_m_senior2: '3rd Yr · Flagged in Report',
  usr_f_seller: '4th Yr · Active OTP Handover',
  usr_f_buyer1: '1st Yr · Locked #1 (Has OTP)',
  usr_f_buyer2: '2nd Yr · Seller & Queue #2',
};

export function LoginScreen() {
  const { login, demoUsers, quickSwitchUser, resetDemoData } = useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [regId, setRegId] = useState('');
  const [passkey, setPasskey] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [genderTab, setGenderTab] = useState('All');
  const [showDemoCreds, setShowDemoCreds] = useState(false);
  const [renderNow] = useState(() => Date.now());

  useEffect(() => {
    if (searchParams.get('reset') === '1') {
      resetDemoData({ clearSessions: true }).then((res) => {
        if (res.ok) {
          setInfoMsg('All test changes erased. Fresh NEC sample data has been restored.');
          navigate('/login', { replace: true });
        }
      });
    }
  }, [searchParams, resetDemoData, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!regId.trim()) errs.regId = 'Registration ID is required.';
    if (!passkey) errs.passkey = 'Passkey is required.';
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSubmitting(true);
    setServerError('');
    const res = await login({ regId, passkey });
    setSubmitting(false);

    if (!res.ok) {
      setServerError(res.error);
      return;
    }
    navigate('/hub');
  };

  const handleQuickSwitch = async (userId) => {
    setServerError('');
    setInfoMsg('');
    const res = await quickSwitchUser(userId);
    if (!res.ok) {
      setServerError(res.error);
      return;
    }
    navigate('/hub');
  };

  const handleResetDemo = async () => {
    setServerError('');
    const res = await resetDemoData();
    if (res.ok) {
      setInfoMsg('Sample NEC users, listings, FIFO queues, OTPs, and reports restored.');
    }
  };

  const filteredDemoUsers = demoUsers.filter((u) =>
    genderTab === 'All' ? true : u.gender === genderTab
  );

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-hairline bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
          <Link
            to="/"
            className="flex items-center gap-3 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
          >
            <BrandLogo subtitle="Narayana Engineering College, Nellore · Campus Welfare" />
          </Link>

          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 rounded-lg border border-rule-strong bg-paper px-3 py-1.5 text-xs font-semibold text-ink hover:border-navy hover:bg-vellum focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
          >
            <ShieldCheck className="h-4 w-4 text-navy" strokeWidth={1.75} aria-hidden="true" />
            <span>Faculty / Anti-Ragging Admin</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-5 px-4 py-6">
        <PortalTrustStrip />

        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          <div className="flex flex-col gap-4 lg:col-span-5">
            <section className="card-surface space-y-5 border-t-[3px] border-t-navy p-6">
              <div className="flex items-center gap-3 border-b border-hairline pb-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-hairline bg-paper text-teal">
                  <LogIn className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </div>
                <div>
                  <h1 className="font-serif text-2xl font-semibold leading-tight text-ink">
                    Student Sign In
                  </h1>
                  <p className="mt-0.5 text-sm text-slate">
                    Enter your 12-character NEC Registration ID and passkey.
                  </p>
                </div>
              </div>

              {serverError && (
                <ToastBanner
                  type="error"
                  message={serverError}
                  onDismiss={() => setServerError('')}
                />
              )}
              {infoMsg && (
                <ToastBanner type="success" message={infoMsg} onDismiss={() => setInfoMsg('')} />
              )}

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <TextInput
                  id="login-regid"
                  label="Registration ID (12 characters)"
                  required
                  maxLength={12}
                  placeholder="e.g. 22NEC0000501"
                  className="font-mono tracking-wide"
                  value={regId}
                  onChange={(e) => setRegId(normalizeRegId(e.target.value))}
                  helper={`12 characters only (${regId.length}/12)`}
                  error={fieldErrors.regId}
                  autoComplete="username"
                />
                <TextInput
                  id="login-passkey"
                  label="Passkey"
                  type="password"
                  required
                  placeholder="Minimum 6 characters"
                  value={passkey}
                  onChange={(e) => setPasskey(e.target.value)}
                  error={fieldErrors.passkey}
                  autoComplete="current-password"
                />

                <Button type="submit" variant="primary" size="lg" fullWidth loading={submitting}>
                  <span>Sign In to Campus Portal</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </Button>
              </form>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-4 text-sm">
                <Link
                  to="/forgot-passkey"
                  className="font-semibold text-teal hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
                >
                  Forgot Passkey?
                </Link>
                <Link
                  to="/signup"
                  className="font-semibold text-teal hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
                >
                  New student? Create account
                </Link>
              </div>
            </section>

            <section className="card-surface space-y-3 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <Info
                    className="h-4 w-4 shrink-0 text-navy"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>Campus Portal &amp; Demo Rules</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDemoCreds((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded border border-rule-strong bg-paper px-2.5 py-1 font-mono text-xs font-medium text-navy hover:bg-vellum focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
                  aria-expanded={showDemoCreds}
                >
                  <span>Prototype Demo Credentials</span>
                  {showDemoCreds ? (
                    <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  )}
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2.5 text-sm sm:grid-cols-2">
                <div className="card-stone space-y-1 p-3">
                  <div className="font-mono text-xs font-medium uppercase tracking-wider text-navy">
                    1st Year Access
                  </div>
                  <p className="leading-relaxed text-slate">
                    Browse &amp; request with Reg&apos;d ID only (max 2 active queue slots).
                  </p>
                </div>
                <div className="card-stone space-y-1 p-3">
                  <div className="font-mono text-xs font-medium uppercase tracking-wider text-navy">
                    2nd–4th Year Sellers
                  </div>
                  <p className="leading-relaxed text-slate">
                    Sell or ₹0 Donate gear using Reg&apos;d ID + Hall Ticket verification.
                  </p>
                </div>
                <div className="card-stone space-y-1 p-3">
                  <div className="font-mono text-xs font-medium uppercase tracking-wider text-navy">
                    FIFO &amp; 4-Digit OTP
                  </div>
                  <p className="leading-relaxed text-slate">
                    Strict #1 seller lock; 3 wrong OTPs enforce a 7-day request block.
                  </p>
                </div>
                <div className="card-stone space-y-1 p-3">
                  <div className="font-mono text-xs font-medium uppercase tracking-wider text-navy">
                    Anti-Ragging Oversight
                  </div>
                  <p className="leading-relaxed text-slate">
                    Safety reports route to Faculty Admin with 2-month suspension powers.
                  </p>
                </div>
              </div>

              {showDemoCreds && (
                <div className="card-stone flex flex-wrap items-center justify-between gap-2 p-3 text-sm text-ink">
                  <div>
                    <span className="font-semibold">Student Passkey:</span>{' '}
                    <code className="rounded border border-hairline bg-white px-1.5 py-0.5 font-mono font-medium">
                      nec123
                    </code>
                  </div>
                  <div>
                    <span className="font-semibold">Faculty Admin PIN:</span>{' '}
                    <code className="rounded border border-hairline bg-white px-1.5 py-0.5 font-mono font-medium">
                      2026
                    </code>
                  </div>
                </div>
              )}
            </section>
          </div>

          <section className="card-surface space-y-4 border-t-[3px] border-t-navy p-6 lg:col-span-7">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <UserCheck
                    className="h-4 w-4 shrink-0 text-teal"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <h2 className="font-serif text-xl font-semibold text-ink">
                    Prototype Demo Quick-Switch
                  </h2>
                </div>
                <p className="text-sm text-slate">
                  One-tap sign in across Seller, Buyers #1 &amp; #2, and both gender portals
                  (passkey:{' '}
                  <code className="rounded border border-hairline bg-paper px-1.5 py-0.5 font-mono text-xs text-ink">
                    nec123
                  </code>
                  ).
                </p>
              </div>
              <Button variant="secondary" size="sm" onClick={handleResetDemo} className="shrink-0">
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                Reset Sample Data
              </Button>
            </div>

            <div className="flex items-center gap-1.5 border-b border-hairline pb-3">
              {['All', 'Male', 'Female'].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setGenderTab(tab)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal ${
                    genderTab === tab ? 'bg-navy text-white' : 'bg-paper text-slate hover:text-ink'
                  }`}
                >
                  {tab === 'All' ? `All (${demoUsers.length})` : `${tab} Portal`}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {filteredDemoUsers.map((u) => {
                const isSuspended =
                  u.suspendedUntil && new Date(u.suspendedUntil).getTime() > renderNow;
                const initials = u.fullName
                  .split(' ')
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase();
                const roleHint =
                  DEMO_ROLE_HINTS[u.id] ||
                  (u.year === '1st' ? 'Buyer-only (1st Year)' : 'Seller & Buyer');

                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => handleQuickSwitch(u.id)}
                    className="flex h-full flex-col justify-between rounded-lg border border-hairline bg-white p-3.5 text-left transition-colors duration-150 hover:border-teal hover:bg-paper focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
                  >
                    <div className="flex w-full items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-hairline bg-paper font-mono text-xs font-medium text-navy">
                          {initials}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-ink">
                            {u.fullName}
                          </div>
                          <div className="truncate font-mono text-xs font-medium tabular-nums text-slate">
                            {u.regId} · {u.year} Yr {u.branch}
                          </div>
                        </div>
                      </div>

                      {isSuspended ? (
                        <Badge status="Suspended" />
                      ) : (
                        <span className="shrink-0 rounded border border-hairline bg-paper px-2 py-0.5 font-mono text-xs font-medium uppercase text-slate">
                          {u.gender}
                        </span>
                      )}
                    </div>

                    <div className="mt-2 w-full truncate pl-10 text-sm text-slate-muted">
                      {isSuspended ? `Blocked until ${formatDate(u.suspendedUntil)}` : roleHint}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
