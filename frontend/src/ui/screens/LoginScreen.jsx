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
    <div className="min-h-screen flex flex-col">
      <header className="bg-white border-b border-[#DCD9D0]">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-3">
            <BrandLogo subtitle="Narayana Engineering College, Nellore · Campus Welfare" />
          </Link>

          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DCD9D0] bg-[#F2F0EA] text-xs font-semibold text-[#18181B] hover:bg-[#E7E4DC]"
          >
            <ShieldCheck className="w-4 h-4 text-[#163052]" strokeWidth={1.75} aria-hidden="true" />
            <span>Faculty / Anti-Ragging Admin</span>
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6 space-y-5">
        <PortalTrustStrip />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 flex flex-col gap-4">
            <section className="card-surface border-t-[3px] border-t-[#163052] p-6 space-y-5">
              <div className="flex items-center gap-3 pb-3 border-b border-[#DCD9D0]">
                <div className="w-9 h-9 rounded-lg bg-[#F2F0EA] border border-[#E4E1D8] text-[#163052] flex items-center justify-center shrink-0">
                  <LogIn className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                </div>
                <div>
                  <h1 className="font-serif text-2xl font-semibold text-[#18181B] leading-tight">
                    Student Sign In
                  </h1>
                  <p className="text-xs text-[#475569] mt-0.5">
                    Enter your 12-character NEC Registration ID and passkey.
                  </p>
                </div>
              </div>

              {serverError && (
                <ToastBanner type="error" message={serverError} onDismiss={() => setServerError('')} />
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
                  <ArrowRight className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                </Button>
              </form>

              <div className="pt-4 border-t border-[#DCD9D0] flex flex-wrap items-center justify-between gap-2 text-xs">
                <Link to="/forgot-passkey" className="font-semibold text-[#163052] hover:underline">
                  Forgot Passkey?
                </Link>
                <Link to="/signup" className="font-semibold text-[#163052] hover:underline">
                  New student? Create account
                </Link>
              </div>
            </section>

            <section className="card-surface p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#18181B]">
                  <Info className="w-4 h-4 text-[#163052] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>Campus Portal &amp; Demo Rules</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDemoCreds((prev) => !prev)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#DCD9D0] bg-[#F2F0EA] font-mono text-[10px] font-semibold text-[#163052] hover:bg-[#E7E4DC]"
                  aria-expanded={showDemoCreds}
                >
                  <span>Prototype Demo Credentials</span>
                  {showDemoCreds ? (
                    <ChevronUp className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                  )}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="card-stone p-3 space-y-1">
                  <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#163052]">
                    1st Year Access
                  </div>
                  <p className="text-[#475569] leading-relaxed">
                    Browse &amp; request with Reg&apos;d ID only (max 2 active queue slots).
                  </p>
                </div>
                <div className="card-stone p-3 space-y-1">
                  <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#163052]">
                    2nd–4th Year Sellers
                  </div>
                  <p className="text-[#475569] leading-relaxed">
                    Sell or ₹0 Donate gear using Reg&apos;d ID + Hall Ticket verification.
                  </p>
                </div>
                <div className="card-stone p-3 space-y-1">
                  <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#163052]">
                    FIFO &amp; 4-Digit OTP
                  </div>
                  <p className="text-[#475569] leading-relaxed">
                    Strict #1 seller lock; 3 wrong OTPs enforce a 7-day request block.
                  </p>
                </div>
                <div className="card-stone p-3 space-y-1">
                  <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#163052]">
                    Anti-Ragging Oversight
                  </div>
                  <p className="text-[#475569] leading-relaxed">
                    Safety reports route to Faculty Admin with 2-month suspension powers.
                  </p>
                </div>
              </div>

              {showDemoCreds && (
                <div className="card-stone p-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#18181B]">
                  <div>
                    <span className="font-semibold">Student Passkey:</span>{' '}
                    <code className="bg-white border border-[#DCD9D0] px-1.5 py-0.5 rounded font-mono font-semibold">
                      nec123
                    </code>
                  </div>
                  <div>
                    <span className="font-semibold">Faculty Admin PIN:</span>{' '}
                    <code className="bg-white border border-[#DCD9D0] px-1.5 py-0.5 rounded font-mono font-semibold">
                      2026
                    </code>
                  </div>
                </div>
              )}
            </section>
          </div>

          <section className="lg:col-span-7 card-surface border-t-[3px] border-t-[#163052] p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-[#163052] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <h2 className="font-serif text-xl font-semibold text-[#18181B]">
                    Prototype Demo Quick-Switch
                  </h2>
                </div>
                <p className="text-xs text-[#475569]">
                  One-tap sign in across Seller, Buyers #1 &amp; #2, and both gender portals (passkey:{' '}
                  <code className="bg-[#F2F0EA] border border-[#E4E1D8] px-1.5 py-0.5 rounded font-mono text-[#18181B]">
                    nec123
                  </code>
                  ).
                </p>
              </div>
              <Button variant="secondary" size="sm" onClick={handleResetDemo} className="shrink-0">
                <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                Reset Sample Data
              </Button>
            </div>

            <div className="flex items-center gap-1.5 border-b border-[#DCD9D0] pb-3">
              {['All', 'Male', 'Female'].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setGenderTab(tab)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors duration-150 ${
                    genderTab === tab
                      ? 'bg-[#163052] text-white'
                      : 'bg-[#F2F0EA] text-[#475569] hover:text-[#18181B]'
                  }`}
                >
                  {tab === 'All' ? `All (${demoUsers.length})` : `${tab} Portal`}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {filteredDemoUsers.map((u) => {
                const isSuspended =
                  u.suspendedUntil && new Date(u.suspendedUntil).getTime() > Date.now();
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
                    className="h-full flex flex-col justify-between text-left p-3.5 rounded-lg border border-[#DCD9D0] bg-white hover:bg-[#F2F0EA] hover:border-[#163052] transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#163052]"
                  >
                    <div className="flex items-start justify-between gap-2 w-full">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-8 h-8 rounded-full border border-[#DCD9D0] bg-[#F2F0EA] font-mono text-[11px] font-semibold text-[#163052] flex items-center justify-center shrink-0">
                          {initials}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#18181B] truncate">
                            {u.fullName}
                          </div>
                          <div className="font-mono text-[11px] font-medium text-[#475569] truncate tabular-nums">
                            {u.regId} · {u.year} Yr {u.branch}
                          </div>
                        </div>
                      </div>

                      {isSuspended ? (
                        <Badge status="Suspended" />
                      ) : (
                        <span className="font-mono text-[10px] font-semibold uppercase px-2 py-0.5 rounded border border-[#E4E1D8] bg-[#F2F0EA] text-[#475569] shrink-0">
                          {u.gender}
                        </span>
                      )}
                    </div>

                    <div className="text-[11px] text-[#475569] mt-2 pl-10 truncate w-full">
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
