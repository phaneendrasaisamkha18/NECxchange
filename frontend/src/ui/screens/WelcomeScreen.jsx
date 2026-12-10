/**
 * @file Public landing view introducing NECxchange verification, FIFO queues, and OTP handover rules.
 * @description Renders hero CTAs, 3-step campus overview cards, and accessible navigation within PublicShell.
 * @module @necxchange/frontend/ui/screens/WelcomeScreen
 */

import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, KeyRound, ListOrdered, LogIn, ShieldCheck, UserCheck } from 'lucide-react';
import { useApp } from '../../state/AppContext.jsx';
import { BrandLogo } from '../components/BrandLogo.jsx';
import { PortalTrustStrip } from '../components/PortalTrustStrip.jsx';
import { PublicShell } from '../components/PublicShell.jsx';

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

/**
 * Renders public top-right portal entry links (Admin, Login, Sign Up).
 * @returns {JSX.Element} Header entry navigation group.
 */
function WelcomeHeaderNav() {
  return (
    <nav aria-label="Entry navigation" className="flex items-center gap-1.5 sm:gap-2">
      <Link
        to="/admin"
        className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-rule-strong bg-paper px-2.5 py-1.5 text-xs font-semibold text-ink hover:border-navy hover:bg-vellum focus:outline-none focus-visible:ring-2 focus-visible:ring-teal sm:px-3"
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
        className="inline-flex min-h-[44px] items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-rule-strong bg-white px-3 py-1.5 text-xs font-semibold text-ink hover:border-navy hover:bg-paper focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
      >
        <LogIn className="h-3.5 w-3.5 text-teal" strokeWidth={1.75} aria-hidden="true" />
        <span>Login</span>
      </Link>
      <Link
        to="/signup"
        className="inline-flex min-h-[44px] items-center justify-center whitespace-nowrap rounded-lg border border-navy bg-navy px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-navy-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
      >
        Sign Up
      </Link>
    </nav>
  );
}

/**
 * Renders the navy editorial hero section with primary campus portal CTAs.
 * @param {object} props - Router navigation callback.
 * @returns {JSX.Element} Hero section block.
 */
function WelcomeHeroSection(props) {
  const { onNavigate } = props;
  return (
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
          onClick={() => onNavigate('/signup')}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-white bg-white px-6 py-2.5 text-sm font-semibold text-navy hover:bg-vellum focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <span>Sign Up</span>
          <ArrowRight className="h-4 w-4 text-teal" strokeWidth={1.75} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => onNavigate('/login')}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-white/30 bg-navy-hover px-5 py-2.5 text-sm font-semibold text-white hover:border-white hover:bg-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <LogIn className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Student Login</span>
        </button>
      </div>
    </section>
  );
}

/**
 * Renders the 3-step campus process cards grid.
 * @returns {JSX.Element} Responsive 3-column grid section.
 */
function WelcomeStepsGrid() {
  return (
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
  );
}

/**
 * Renders the landing welcome screen for NECxchange.
 * @returns {JSX.Element} Full public landing view.
 */
export function WelcomeScreen() {
  const navigate = useNavigate();
  const { serviceStatus } = useApp();

  return (
    <PublicShell maxWidth="max-w-6xl" headerRight={<WelcomeHeaderNav />}>
      <div className="flex flex-1 flex-col justify-center space-y-6 py-2">
        <div className="flex justify-center">
          <BrandLogo variant="hero" slogan="By students for students" />
        </div>
        <PortalTrustStrip serviceStatus={serviceStatus} />
        <WelcomeHeroSection onNavigate={navigate} />
        <WelcomeStepsGrid />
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
      </div>
    </PublicShell>
  );
}
