import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ShieldCheck, RotateCcw, ArrowRight, LogIn, ChevronDown, ChevronUp } from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { BrandLogo } from '../components/BrandLogo';
import { PortalTrustStrip } from '../components/PortalTrustStrip';
import { Button } from '../components/Button';
import { TextInput } from '../components/FormField';
import { ToastBanner } from '../components/ToastBanner';
import { Badge } from '../components/Badge';
import { DraftingBackdrop } from '../components/sketches/DraftingBackdrop';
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

const PORTAL_RULES = [
  {
    heading: '1st Year Access',
    body: "Browse & request with rostered Reg'd ID only (max 2 active queue slots).",
  },
  {
    heading: '2nd–4th Year Sellers',
    body: "Sell or ₹0 Donate gear using Reg'd ID + locked Hall Ticket verification.",
  },
  {
    heading: 'FIFO & 4-Digit OTP',
    body: 'Strict #1 seller lock with 48h timeout; 3 wrong OTPs enforce a 7-day request block.',
  },
  {
    heading: 'Anti-Ragging Oversight',
    body: 'Safety reports route to Faculty Admin case files with 2-month suspension powers.',
  },
];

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
  const [showDemoList, setShowDemoList] = useState(true);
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
    <div className="relative flex min-h-screen flex-col">
      <DraftingBackdrop variant="login" />

      <header className="relative z-10 border-b border-hairline bg-paper">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4">
          <Link
            to="/"
            className="flex items-center gap-3 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
          >
            <BrandLogo subtitle="Narayana Engineering College, Nellore · Campus Welfare" />
          </Link>

          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-teal hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
          >
            <ShieldCheck className="h-4 w-4 text-navy" strokeWidth={1.75} aria-hidden="true" />
            <span>Faculty / Anti-Ragging Admin</span>
          </Link>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-2xl flex-1 space-y-10 px-4 py-8">
        <PortalTrustStrip />

        <div className="space-y-4">
          <div>
            <div className="flex items-center gap-2 font-mono text-xs font-medium uppercase tracking-[0.08em] text-navy">
              <LogIn className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Campus Student Portal</span>
            </div>
            <h1 className="mt-1 font-serif text-2xl font-semibold text-ink sm:text-3xl">
              Student Sign In
            </h1>
            <div className="mt-2 h-[2px] w-14 bg-brass" aria-hidden="true" />
            <p className="mt-2 text-sm text-slate">
              Enter your 12-character NEC Registration ID and passkey.
            </p>
          </div>

          <section className="card-surface space-y-5 p-6">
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
                className="font-medium text-teal hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
              >
                Forgot Passkey?
              </Link>
              <Link
                to="/signup"
                className="font-medium text-teal hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
              >
                New student? Create account
              </Link>
            </div>
          </section>
        </div>

        <section aria-label="Prototype Demo Quick-Switch" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-3">
            <button
              type="button"
              onClick={() => setShowDemoList((prev) => !prev)}
              aria-expanded={showDemoList}
              className="inline-flex items-center gap-2 text-left font-serif text-xl font-semibold text-ink hover:text-teal focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
            >
              <span>Prototype Demo Credentials &amp; Quick-Switch</span>
              {showDemoList ? (
                <ChevronUp className="h-4 w-4 text-slate" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate" strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>

            <Button variant="secondary" size="sm" onClick={handleResetDemo}>
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Reset Sample Data
            </Button>
          </div>

          {showDemoList && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate">
                <span>
                  Student Passkey: <code className="font-mono font-medium text-ink">nec123</code>
                </span>
                <span>
                  Faculty Admin PIN: <code className="font-mono font-medium text-ink">2026</code>
                </span>
              </div>

              <div className="flex items-center gap-5 border-b border-hairline">
                {['All', 'Male', 'Female'].map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setGenderTab(tab)}
                    className={`border-b-2 pb-2 text-sm font-medium transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal ${
                      genderTab === tab
                        ? 'border-teal text-ink'
                        : 'border-transparent text-slate hover:text-ink'
                    }`}
                  >
                    {tab === 'All' ? `All (${demoUsers.length})` : `${tab} Portal`}
                  </button>
                ))}
              </div>

              <div className="divide-y divide-hairline border-b border-hairline">
                {filteredDemoUsers.map((u) => {
                  const isSuspended =
                    u.suspendedUntil && new Date(u.suspendedUntil).getTime() > renderNow;
                  const roleHint =
                    DEMO_ROLE_HINTS[u.id] ||
                    (u.year === '1st' ? 'Buyer-only (1st Year)' : 'Seller & Buyer');

                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => handleQuickSwitch(u.id)}
                      className="flex w-full flex-wrap items-center justify-between gap-3 px-2 py-3 text-left transition-colors duration-150 hover:bg-paper focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-base font-medium text-ink">{u.fullName}</span>
                          <span className="font-mono text-xs text-slate">
                            {u.regId} · {u.year} Yr {u.branch}
                          </span>
                        </div>
                        <div className="text-sm text-slate-muted">
                          {isSuspended ? `Blocked until ${formatDate(u.suspendedUntil)}` : roleHint}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {isSuspended ? (
                          <Badge status="Suspended" />
                        ) : (
                          <span className="font-mono text-xs uppercase tracking-[0.08em] text-slate">
                            {u.gender}
                          </span>
                        )}
                        <ArrowRight
                          className="h-4 w-4 text-teal"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        <section aria-label="Campus Portal Rules" className="space-y-3">
          <h2 className="font-serif text-xl font-semibold text-ink">Campus Governance Rules</h2>
          <div className="grid grid-cols-1 border-y border-hairline sm:grid-cols-2">
            {PORTAL_RULES.map((rule, idx) => (
              <div
                key={rule.heading}
                className={`space-y-1 py-4 ${
                  idx % 2 === 0 ? 'sm:border-r sm:border-hairline sm:pr-6' : 'sm:pl-6'
                } ${idx < 2 ? 'border-b border-hairline' : 'border-b border-hairline last:border-b-0 sm:border-b-0'}`}
              >
                <div className="font-mono text-xs font-medium uppercase tracking-[0.08em] text-navy">
                  {rule.heading}
                </div>
                <p className="text-sm text-slate">{rule.body}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
