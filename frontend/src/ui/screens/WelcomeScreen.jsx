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
import { Button } from '../components/Button';

const STEP_CARDS = [
  {
    number: '01',
    title: 'Verify Once',
    description:
      "Sign up with Reg'd ID + phone (1st–4th Year) and auto-route into Male or Female portals.",
    icon: UserCheck,
    topBorder: 'border-t-4 border-t-[#0F766E]',
    badgeStyle: 'bg-[#E6F7F5] text-[#0F766E] border-[#99D5DC]',
    iconBoxStyle: 'bg-[#0F766E] text-white',
  },
  {
    number: '02',
    title: 'FIFO Request Queue',
    description:
      "Seniors (2nd–4th Year, verified with Reg'd ID + Hall Ticket) list items (Sell or ₹0 Donate) at A-Block, B-Block, Canteen, or Library.",
    icon: ListOrdered,
    topBorder: 'border-t-4 border-t-[#0284C7]',
    badgeStyle: 'bg-[#E0F2FE] text-[#0369A1] border-[#BAE6FD]',
    iconBoxStyle: 'bg-[#0284C7] text-white',
  },
  {
    number: '03',
    title: '4-Digit OTP Handover',
    description:
      'Meet on campus, check the item, and confirm handover with a 4-digit OTP.',
    icon: KeyRound,
    topBorder: 'border-t-4 border-t-[#D97706]',
    badgeStyle: 'bg-[#FEF3C7] text-[#B45309] border-[#FCD34D]',
    iconBoxStyle: 'bg-[#D97706] text-white',
  },
];

export function WelcomeScreen() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-[#EEF3F8] flex flex-col">
      <header className="bg-white border-t-4 border-t-[#0F766E] border-b border-[#D7E1EC]">
        <div className="max-w-5xl mx-auto px-4 min-h-16 py-2 flex flex-wrap items-center justify-between gap-2.5">
          <Link to="/" className="flex items-center gap-2.5">
            <BrandLogo />
            <span className="hidden sm:inline-flex px-2 py-0.5 rounded-md bg-[#E6F7F5] border border-[#99D5DC] text-[11px] font-bold text-[#0F766E]">
              NEC, Nellore
            </span>
          </Link>

          <nav aria-label="Entry navigation" className="flex items-center gap-1.5 sm:gap-2">
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border border-[#FCD34D] bg-[#FEF3C7] text-[11px] sm:text-xs font-bold text-[#92400E] hover:bg-[#FDE68A] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706] whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#B45309] shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Faculty / Anti-Ragging Portal</span>
              <span className="sm:hidden">Admin</span>
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-[11px] sm:text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
              <span>Login</span>
            </Link>
            <Link
              to="/signup"
              className="inline-flex items-center justify-center px-3.5 py-1.5 rounded-lg border border-[#0F766E] bg-[#0F766E] text-[11px] sm:text-xs font-semibold text-white hover:bg-[#0D5F58] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] whitespace-nowrap"
            >
              Sign Up
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-5 sm:py-6 space-y-5 flex flex-col justify-center">
        <div className="flex justify-center">
          <BrandLogo variant="hero" slogan="By students for students" />
        </div>

        <section className="rounded-xl bg-[#0B434B] border border-[#083238] shadow-card p-5 sm:p-7 space-y-4">
          <div className="space-y-2.5 max-w-3xl">
            <h2 className="text-2xl sm:text-3xl font-bold text-white leading-tight">
              Student-to-student gear sharing to cut waste and costs.
            </h2>
            <p className="text-sm sm:text-[15px] text-[#D9EEF0] leading-relaxed">
              Buy, sell, or donate (₹0) drafters, lab aprons, and calculators across CSE, ECE,
              EEE, AI, AIML, Civil, and Mechanical with gender-separated portals and OTP handovers.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button
              variant="amber"
              size="lg"
              onClick={() => navigate('/signup')}
              className="px-6"
            >
              <span>Sign Up</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Button>
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="inline-flex items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold bg-white text-[#0B434B] border border-white hover:bg-[#E6F7F5] focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <LogIn className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
              <span>Student Login</span>
            </button>
          </div>
        </section>

        <section aria-label="How it works" className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {STEP_CARDS.map((step) => {
            const Icon = step.icon;
            return (
              <div key={step.number} className={`card-surface ${step.topBorder} p-4 sm:p-5 space-y-3`}>
                <div className="flex items-center justify-between">
                  <span
                    className={`text-xs font-bold border px-2.5 py-0.5 rounded-md tabular-nums ${step.badgeStyle}`}
                  >
                    STEP {step.number}
                  </span>
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center ${step.iconBoxStyle}`}
                  >
                    <Icon className="w-4 h-4" strokeWidth={2.2} aria-hidden="true" />
                  </div>
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm sm:text-base font-bold text-[#0F172A]">
                    {step.number} · {step.title}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-[#475569] leading-relaxed">
                    {step.description}
                  </p>
                </div>
              </div>
            );
          })}
        </section>

        <footer className="card-surface px-4 py-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-xs font-semibold text-[#334155]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#0F766E]" aria-hidden="true" />
            Gender-Separated Portals
          </span>
          <span className="text-[#CBD5E1]" aria-hidden="true">
            ·
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#0284C7]" aria-hidden="true" />
            1st-Year Month-1 Reg&apos;d ID Access
          </span>
          <span className="text-[#CBD5E1]" aria-hidden="true">
            ·
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#D97706]" aria-hidden="true" />
            4-Digit OTP Verification
          </span>
          <span className="text-[#CBD5E1]" aria-hidden="true">
            ·
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#059669]" aria-hidden="true" />
            Faculty Anti-Ragging Oversight.
          </span>
        </footer>
      </main>
    </div>
  );
}
