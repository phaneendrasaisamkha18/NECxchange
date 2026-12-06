import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, ArrowRight, UserCheck, ListOrdered, KeyRound, LogIn } from 'lucide-react';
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
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-hairline bg-white">
        <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-2.5 px-4 py-2">
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
          >
            <BrandLogo />
            <span className="hidden rounded border border-hairline bg-paper px-2 py-0.5 font-mono text-xs font-medium uppercase tracking-wider text-slate sm:inline-flex">
              NEC, Nellore
            </span>
          </Link>

          <nav aria-label="Entry navigation" className="flex items-center gap-1.5 sm:gap-2">
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-rule-strong bg-paper px-2.5 py-1.5 text-xs font-semibold text-ink hover:border-navy hover:bg-vellum focus:outline-none focus-visible:ring-2 focus-visible:ring-teal sm:px-3"
            >
              <ShieldCheck
                className="h-3.5 w-3.5 shrink-0 text-navy"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Faculty / Anti-Ragging Portal</span>
              <span className="sm:hidden">Admin</span>
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-rule-strong bg-white px-3 py-1.5 text-xs font-semibold text-ink hover:border-navy hover:bg-paper focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
            >
              <LogIn className="h-3.5 w-3.5 text-teal" strokeWidth={1.75} aria-hidden="true" />
              <span>Login</span>
            </Link>
            <Link
              to="/signup"
              className="inline-flex items-center justify-center whitespace-nowrap rounded-lg border border-navy bg-navy px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-navy-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
            >
              Sign Up
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center space-y-6 px-4 py-6 sm:py-8">
        <div className="flex justify-center">
          <BrandLogo variant="hero" slogan="By students for students" />
        </div>

        <section className="space-y-4 rounded-lg border border-navy-hover bg-navy p-6 shadow-card sm:p-8">
          <div className="max-w-3xl space-y-2.5">
            <div className="font-mono text-xs font-medium uppercase tracking-[0.14em] text-vellum">
              CAMPUS ACADEMIC GEAR EXCHANGE
            </div>
            <h1 className="font-serif text-2xl font-semibold leading-tight text-white sm:text-4xl">
              Student-to-student gear sharing to cut waste and costs.
            </h1>
            <p className="text-sm leading-relaxed text-vellum sm:text-base">
              Buy, sell, or donate (₹0) drafters, lab aprons, scientific calculators, and textbooks
              across all 7 NEC branches — CSE, ECE, EEE, AI, AIML, Civil, and Mechanical — with
              gender-separated portals and OTP handovers.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => navigate('/signup')}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-white bg-white px-6 py-2.5 text-sm font-semibold text-navy hover:bg-vellum focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <span>Sign Up</span>
              <ArrowRight className="h-4 w-4 text-teal" strokeWidth={1.75} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/30 bg-navy-hover px-5 py-2.5 text-sm font-semibold text-white hover:border-white hover:bg-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <LogIn className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Student Login</span>
            </button>
          </div>
        </section>

        <section aria-label="How it works" className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {STEP_CARDS.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.number}
                className="card-surface space-y-3 border-t-[3px] border-t-navy p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded border border-hairline bg-paper px-2 py-0.5 font-mono text-xs font-medium tabular-nums text-navy">
                    STEP {step.number}
                  </span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-hairline bg-paper text-teal">
                    <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <h2 className="font-serif text-lg font-semibold text-ink">
                    <span className="font-semibold text-brass">{step.number}</span> · {step.title}
                  </h2>
                  <p className="text-sm leading-relaxed text-slate">{step.description}</p>
                </div>
              </div>
            );
          })}
        </section>

        <footer className="card-stone flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 px-4 py-3 text-sm font-medium text-slate">
          <span>Gender-Separated Portals</span>
          <span className="text-slate-muted" aria-hidden="true">
            ·
          </span>
          <span>1st-Year Month-1 Reg&apos;d ID Access</span>
          <span className="text-slate-muted" aria-hidden="true">
            ·
          </span>
          <span>4-Digit OTP Verification</span>
          <span className="text-slate-muted" aria-hidden="true">
            ·
          </span>
          <span>Faculty Anti-Ragging Oversight</span>
        </footer>
      </main>
    </div>
  );
}
