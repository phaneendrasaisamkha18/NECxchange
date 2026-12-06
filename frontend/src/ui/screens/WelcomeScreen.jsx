import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, ArrowRight, LogIn } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { Button } from '../components/Button';
import { DraftingBackdrop } from '../components/sketches/DraftingBackdrop';

const STEP_ITEMS = [
  {
    number: '01',
    title: 'Verify Once',
    description:
      "Sign up with your rostered 12-character Reg'd ID + phone (1st–4th Year) and route directly into Male or Female portals.",
  },
  {
    number: '02',
    title: 'FIFO Request Queue',
    description:
      "Seniors (2nd–4th Year, verified with Reg'd ID + Hall Ticket) list items (Sell or ₹0 Donate) at A-Block, B-Block, Canteen, or Library.",
  },
  {
    number: '03',
    title: '4-Digit OTP Handover',
    description:
      'Meet on campus, complete the 3-point inspection checklist, and confirm handover with a 4-digit OTP.',
  },
];

export function WelcomeScreen() {
  const navigate = useNavigate();

  return (
    <div className="relative flex min-h-screen flex-col">
      <DraftingBackdrop variant="welcome" />

      <header className="relative z-10 border-b border-hairline bg-paper">
        <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2">
          <Link
            to="/"
            className="flex items-center gap-3 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
          >
            <BrandLogo subtitle="NEC, Nellore" />
          </Link>

          <nav aria-label="Entry navigation" className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate hover:bg-vellum hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
            >
              <ShieldCheck
                className="h-4 w-4 shrink-0 text-navy"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Faculty / Anti-Ragging Portal</span>
              <span className="sm:hidden">Admin</span>
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-muted bg-white px-3 py-1.5 text-sm font-medium text-ink hover:border-navy hover:bg-paper focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
            >
              <LogIn className="h-3.5 w-3.5 text-navy" strokeWidth={1.75} aria-hidden="true" />
              <span>Login</span>
            </Link>
            <Link
              to="/signup"
              className="inline-flex items-center justify-center whitespace-nowrap rounded-lg border border-navy bg-navy px-4 py-1.5 text-sm font-medium text-white hover:bg-navy-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-teal focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
            >
              Sign Up
            </Link>
          </nav>
        </div>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center space-y-14 px-4 py-12 sm:py-16">
        <section className="max-w-3xl space-y-6">
          <BrandLogo variant="hero" slogan="By students for students" />

          <div className="space-y-4 border-t border-hairline pt-6">
            <p className="font-mono text-xs font-medium uppercase tracking-[0.08em] text-navy">
              CAMPUS ACADEMIC GEAR EXCHANGE · NARAYANA ENGINEERING COLLEGE
            </p>
            <div>
              <h1 className="font-serif text-hero font-semibold text-ink sm:text-4xl">
                Student-to-student gear sharing to cut waste and costs.
              </h1>
              <div className="mt-3 h-[2px] w-16 bg-brass" aria-hidden="true" />
            </div>
            <p className="max-w-2xl text-base text-slate">
              Buy, sell, or donate (₹0) drafters, lab aprons, scientific calculators, and textbooks
              across all 7 NEC branches — CSE, ECE, EEE, AI, AIML, Civil, and Mechanical — with
              gender-separated portals and OTP handovers.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button variant="primary" size="lg" onClick={() => navigate('/signup')}>
              <span>Sign Up</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </Button>
            <Button variant="secondary" size="lg" onClick={() => navigate('/login')}>
              <LogIn className="h-4 w-4 text-navy" strokeWidth={1.75} aria-hidden="true" />
              <span>Student Login</span>
            </Button>
          </div>
        </section>

        <section
          aria-label="How it works"
          className="grid grid-cols-1 gap-8 border-t border-hairline pt-8 md:grid-cols-3"
        >
          {STEP_ITEMS.map((step) => (
            <div key={step.number} className="space-y-2">
              <div className="font-serif text-xl font-semibold text-brass">{step.number}</div>
              <h2 className="font-serif text-xl font-semibold text-ink">{step.title}</h2>
              <p className="text-sm text-slate">{step.description}</p>
            </div>
          ))}
        </section>

        <footer className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-hairline pt-6 text-sm text-slate-muted">
          <span>Gender-Separated Portals</span>
          <span aria-hidden="true">·</span>
          <span>Roster-Verified Reg&apos;d ID Access</span>
          <span aria-hidden="true">·</span>
          <span>4-Digit OTP Verification</span>
          <span aria-hidden="true">·</span>
          <span>Faculty Anti-Ragging Oversight</span>
        </footer>
      </main>
    </div>
  );
}
