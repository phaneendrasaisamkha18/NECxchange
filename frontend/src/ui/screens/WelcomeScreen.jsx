import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  ArrowRight,
  UserCheck,
  ListOrdered,
  KeyRound,
  LogIn,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';

const STEP_CARDS = [
  {
    number: '01',
    title: 'Verify Once',
    description:
      "Sign up with Reg'd ID + phone (1st–4th Year) and auto-route into Male or Female portals.",
    icon: UserCheck,
  },
  {
    number: '02',
    title: 'FIFO Request Queue',
    description:
      "Seniors (2nd–4th Year, verified with Reg'd ID + Hall Ticket) list items (Sell or ₹0 Donate) at A-Block, B-Block, Canteen, or Library.",
    icon: ListOrdered,
  },
  {
    number: '03',
    title: '4-Digit OTP Handover',
    description:
      'Meet on campus, inspect the item in person, and confirm handover with a 4-digit OTP.',
    icon: KeyRound,
  },
];

export function WelcomeScreen() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-white border-b border-[#DCD9D0]">
        <div className="max-w-6xl mx-auto px-4 min-h-16 py-2 flex flex-wrap items-center justify-between gap-2.5">
          <Link to="/" className="flex items-center gap-2.5">
            <BrandLogo />
            <span className="hidden sm:inline-flex px-2 py-0.5 rounded bg-[#F2F0EA] border border-[#E4E1D8] font-mono text-[10px] font-semibold uppercase tracking-wider text-[#475569]">
              NEC, Nellore
            </span>
          </Link>

          <nav aria-label="Entry navigation" className="flex items-center gap-1.5 sm:gap-2">
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border border-[#DCD9D0] bg-[#F2F0EA] text-xs font-semibold text-[#18181B] hover:bg-[#E7E4DC] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#163052] whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#163052] shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className="hidden sm:inline">Faculty / Anti-Ragging Portal</span>
              <span className="sm:hidden">Admin</span>
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg border border-[#DCD9D0] bg-white text-xs font-semibold text-[#18181B] hover:bg-[#F2F0EA] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#163052] whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5 text-[#163052]" strokeWidth={1.75} aria-hidden="true" />
              <span>Login</span>
            </Link>
            <Link
              to="/signup"
              className="inline-flex items-center justify-center px-3.5 py-1.5 rounded-lg border border-[#163052] bg-[#163052] text-xs font-semibold text-white hover:bg-[#10243E] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#163052] whitespace-nowrap"
            >
              Sign Up
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6 sm:py-8 space-y-6 flex flex-col justify-center">
        <div className="flex justify-center">
          <BrandLogo variant="hero" slogan="By students for students" />
        </div>

        <section className="rounded-xl bg-[#163052] border border-[#0F223A] shadow-card p-6 sm:p-8 space-y-4">
          <div className="space-y-2.5 max-w-3xl">
            <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#CBD5E1]">
              CAMPUS ACADEMIC GEAR EXCHANGE
            </div>
            <h1 className="font-serif text-2xl sm:text-4xl font-semibold text-white leading-tight">
              Student-to-student gear sharing to cut waste and costs.
            </h1>
            <p className="text-sm sm:text-[15px] text-[#E2E8F0] leading-relaxed">
              Buy, sell, or donate (₹0) drafters, lab aprons, scientific calculators, and textbooks
              across all 7 NEC branches — CSE, ECE, EEE, AI, AIML, Civil, and Mechanical — with
              gender-separated portals and OTP handovers.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => navigate('/signup')}
              className="inline-flex items-center justify-center gap-2 rounded-lg px-6 py-2.5 text-sm font-semibold bg-white text-[#163052] border border-white hover:bg-[#F2F0EA] focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <span>Sign Up</span>
              <ArrowRight className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="inline-flex items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold bg-[#0F223A] text-white border border-[#2D4F7A] hover:bg-[#1E3B61] focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <LogIn className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Student Login</span>
            </button>
          </div>
        </section>

        <section aria-label="How it works" className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {STEP_CARDS.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.number}
                className="card-surface border-t-[3px] border-t-[#163052] p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-semibold bg-[#F2F0EA] text-[#163052] border border-[#E4E1D8] px-2 py-0.5 rounded tabular-nums">
                    STEP {step.number}
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-[#F2F0EA] border border-[#E4E1D8] text-[#163052] flex items-center justify-center">
                    <Icon className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <h2 className="font-serif text-lg font-semibold text-[#18181B]">
                    {step.number} · {step.title}
                  </h2>
                  <p className="text-xs sm:text-[13px] text-[#475569] leading-relaxed">
                    {step.description}
                  </p>
                </div>
              </div>
            );
          })}
        </section>

        <footer className="card-stone px-4 py-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-xs font-medium text-[#475569]">
          <span>Gender-Separated Portals</span>
          <span className="text-[#94A3B8]" aria-hidden="true">
            ·
          </span>
          <span>1st-Year Month-1 Reg&apos;d ID Access</span>
          <span className="text-[#94A3B8]" aria-hidden="true">
            ·
          </span>
          <span>4-Digit OTP Verification</span>
          <span className="text-[#94A3B8]" aria-hidden="true">
            ·
          </span>
          <span>Faculty Anti-Ragging Oversight</span>
        </footer>
      </main>
    </div>
  );
}
