import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ShieldCheck,
  RotateCcw,
  ArrowRight,
  UserCheck,
  Lock,
  KeyRound,
  Leaf,
  Info,
  LogIn,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { BrandLogo } from '../components/BrandLogo';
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
    <div className="min-h-screen bg-[#EEF3F8] flex flex-col">
      <header className="bg-white border-t-4 border-t-[#0F766E] border-b border-[#D7E1EC]">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-3">
            <BrandLogo subtitle="Narayana Engineering College, Nellore · UN SDG 12" />
          </Link>

          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#FCD34D] bg-[#FEF3C7] text-xs font-bold text-[#92400E] hover:bg-[#FDE68A]"
          >
            <ShieldCheck className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
            <span>Faculty / Anti-Ragging Admin</span>
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="card-surface border-l-4 border-l-[#0F766E] px-4 py-3 flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#F0FDFA] border border-[#99D5DC] text-[#0F766E] flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <div className="text-xs font-bold text-[#0F172A]">Gender-Scoped Portals</div>
              <div className="text-[11px] text-[#64748B]">
                Private seller contact until locked
              </div>
            </div>
          </div>
          <div className="card-surface border-l-4 border-l-[#D97706] px-4 py-3 flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#FEF3C7] border border-[#FCD34D] text-[#B45309] flex items-center justify-center shrink-0">
              <KeyRound className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <div className="text-xs font-bold text-[#0F172A]">FIFO Queue &amp; 4-Digit OTP</div>
              <div className="text-[11px] text-[#64748B]">
                Verified in-person campus handover
              </div>
            </div>
          </div>
          <div className="card-surface border-l-4 border-l-[#059669] px-4 py-3 flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-[#059669] flex items-center justify-center shrink-0">
              <Leaf className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <div className="text-xs font-bold text-[#0F172A]">Zero-Rupee Donation Box</div>
              <div className="text-[11px] text-[#64748B]">
                Anti-ragging monitored reuse (SDG 12)
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-5 flex flex-col gap-4">
            <section className="card-surface border-t-4 border-t-[#0F766E] p-6 space-y-5">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-[#E6F7F5] border border-[#99D5DC] text-[#0F766E] flex items-center justify-center shrink-0">
                  <LogIn className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-[#0F172A]">Student Sign In</h1>
                  <p className="text-xs text-[#475569]">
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
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Button>
              </form>

              <div className="pt-4 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-xs">
                <Link to="/forgot-passkey" className="font-semibold text-[#0F766E] hover:underline">
                  Forgot Passkey?
                </Link>
                <Link to="/signup" className="font-semibold text-[#0F766E] hover:underline">
                  New student? Create account
                </Link>
              </div>
            </section>

            <section className="card-surface bg-[#F8FAFC] p-4 space-y-2.5 flex-1">
              <div className="flex items-center gap-2 text-xs font-bold text-[#0F172A]">
                <Info className="w-4 h-4 text-[#0F766E] shrink-0" aria-hidden="true" />
                <span>Prototype Access Guide</span>
              </div>
              <ul className="space-y-1.5 text-xs text-[#475569] leading-relaxed">
                <li>
                  · <strong>Demo Passkey:</strong>{' '}
                  <code className="bg-white border border-[#DCE4EE] px-1.5 py-0.5 rounded font-mono text-[#0F172A]">
                    nec123
                  </code>{' '}
                  for all seeded accounts.
                </li>
                <li>
                  · <strong>1st Year:</strong> Browse, buy, and request with Reg&apos;d ID (max 2 active).
                </li>
                <li>
                  · <strong>2nd–4th Year:</strong> List gear for Sell or ₹0 Donate using Reg&apos;d ID + Hall Ticket.
                </li>
                <li>
                  · <strong>Faculty Admin PIN:</strong>{' '}
                  <code className="bg-white border border-[#DCE4EE] px-1.5 py-0.5 rounded font-mono text-[#0F172A]">
                    2026
                  </code>{' '}
                  (Prototype Only).
                </li>
              </ul>
            </section>
          </div>

          <section className="lg:col-span-7 card-surface border-t-4 border-t-[#0284C7] p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-[#0284C7] shrink-0" aria-hidden="true" />
                  <h2 className="text-base font-bold text-[#0F172A]">
                    Prototype Demo Quick-Switch
                  </h2>
                </div>
                <p className="text-xs text-[#64748B]">
                  One-tap sign in across Seller, Buyers #1 &amp; #2, and both gender portals (passkey:{' '}
                  <code className="bg-[#F1F5F9] px-1.5 py-0.5 rounded font-mono text-[#0F172A]">
                    nec123
                  </code>
                  ).
                </p>
              </div>
              <Button variant="secondary" size="sm" onClick={handleResetDemo} className="shrink-0">
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Reset Sample Data
              </Button>
            </div>

            <div className="flex items-center gap-1.5 border-b border-[#E2E8F0] pb-3">
              {['All', 'Male', 'Female'].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setGenderTab(tab)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors duration-150 ${
                    genderTab === tab
                      ? 'bg-[#0F766E] text-white'
                      : 'bg-[#F1F5F9] text-[#475569] hover:text-[#0F172A]'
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
                const isFemale = u.gender === 'Female';

                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => handleQuickSwitch(u.id)}
                    className="h-full flex flex-col justify-between text-left p-3.5 rounded-lg border border-[#DCE4EE] bg-white hover:bg-[#F0FDFA] hover:border-[#0F766E] transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                  >
                    <div className="flex items-start justify-between gap-2 w-full">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-8 h-8 rounded-full border text-[11px] font-bold flex items-center justify-center shrink-0 ${
                            isFemale
                              ? 'bg-[#FEF3C7] border-[#FCD34D] text-[#92400E]'
                              : 'bg-[#E0F2FE] border-[#BAE6FD] text-[#0369A1]'
                          }`}
                        >
                          {initials}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#0F172A] truncate">
                            {u.fullName}
                          </div>
                          <div className="text-[11px] font-medium text-[#475569] truncate tabular-nums">
                            {u.regId} · {u.year} Yr {u.branch}
                          </div>
                        </div>
                      </div>

                      {isSuspended ? (
                        <Badge status="Suspended" />
                      ) : (
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded border shrink-0 ${
                            isFemale
                              ? 'bg-[#FEF3C7] border-[#FCD34D] text-[#92400E]'
                              : 'bg-[#E0F2FE] border-[#BAE6FD] text-[#0369A1]'
                          }`}
                        >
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
