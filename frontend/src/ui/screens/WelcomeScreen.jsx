/**
 * @file Public landing view introducing NECxchange campus gear sharing and verification rules.
 * @description Uses clean Outfit and DM Sans typography without decorative clutter.
 * @module @necxchange/frontend/ui/screens/WelcomeScreen
 */

import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck, UserPlus } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo.jsx';
import { PublicShell } from '../components/PublicShell.jsx';

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'NEC Roster Verified',
    description:
      'Every student is verified against the official NEC Nellore roster by Registration ID, locking branch, year, and Male or Female portal access.',
  },
  {
    step: '02',
    title: 'Request & Reserve',
    description:
      'Students queue in strict request order with up to 2 active reservations per buyer to prevent hoarding across campus departments.',
  },
  {
    step: '03',
    title: 'Campus Inspection & 4-Digit OTP Handover',
    description:
      'After the buyer inspects the gear in person on campus, a single-use 4-digit OTP completes the verified transfer.',
  },
];

function WelcomeHeaderAction() {
  return (
    <div className="flex items-center gap-2">
      <Link
        to="/admin"
        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold text-ink-soft hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-text"
      >
        <ShieldCheck className="h-4 w-4 text-accent-text" strokeWidth={1.75} aria-hidden="true" />
        <span>Faculty Admin Portal</span>
      </Link>
      <Link
        to="/login"
        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-card hover:bg-navy-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-text"
      >
        <span>Sign In</span>
        <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
      </Link>
    </div>
  );
}

function HeroSection() {
  return (
    <section
      aria-labelledby="welcome-hero-heading"
      className="rounded-xl bg-ink p-6 text-card shadow-card sm:p-10"
    >
      <div className="max-w-3xl space-y-5">
        <p className="text-sm font-medium text-emerald-tint">
          Narayana Engineering College, Nellore · Male &amp; Female Portals
        </p>

        <h1
          id="welcome-hero-heading"
          className="font-display text-3xl font-bold leading-tight text-card sm:text-4xl"
        >
          Pass academic gear across NEC — ₹0 donations and fair student resale.
        </h1>

        <p className="max-w-2xl text-base leading-relaxed text-canvas/85">
          Keep drafters, lab aprons, calculators, and reference books circulating between seniors
          and juniors through roster-verified student accounts and safe daytime campus handovers.
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Link
            to="/login"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-card px-5 py-2.5 text-sm font-semibold text-ink transition-colors duration-150 hover:bg-canvas focus:outline-none focus-visible:ring-2 focus-visible:ring-card"
          >
            <span>Student Sign In</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </Link>
          <Link
            to="/signup"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-card/40 bg-transparent px-5 py-2.5 text-sm font-semibold text-card transition-colors duration-150 hover:border-card hover:bg-navy-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-card"
          >
            <UserPlus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Create Student Account</span>
          </Link>
        </div>
      </div>
    </section>
  );
}

function WorkflowStepCards() {
  return (
    <section aria-label="How NECxchange works" className="grid grid-cols-1 gap-5 md:grid-cols-3">
      {HOW_IT_WORKS_STEPS.map((card) => (
        <article
          key={card.step}
          className="flex flex-col gap-3 rounded-xl border border-border bg-card p-6 shadow-card"
        >
          <div className="text-sm font-semibold tabular-nums text-accent-text">{card.step}</div>
          <h2 className="font-display text-lg font-semibold leading-snug text-ink">{card.title}</h2>
          <p className="text-sm leading-relaxed text-ink-soft">{card.description}</p>
        </article>
      ))}
    </section>
  );
}

function WelcomeFooter() {
  return (
    <footer className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border pt-5 text-sm text-muted">
      <span>Narayana Engineering College (NEC), Nellore · Zero-Ragging Verified Exchange</span>
      <span>Need-help escalations route directly to Faculty Committee review.</span>
    </footer>
  );
}

/**
 * Public Landing Screen introducing NECxchange portal rules and entry routes.
 *
 * @returns {JSX.Element} Complete accessible landing page inside PublicShell.
 */
export function WelcomeScreen() {
  return (
    <PublicShell maxWidth="max-w-6xl" headerRight={<WelcomeHeaderAction />}>
      <div className="flex flex-1 flex-col gap-6">
        <BrandLogo variant="hero" subtitle="By students, for students" />
        <HeroSection />
        <WorkflowStepCards />
        <WelcomeFooter />
      </div>
    </PublicShell>
  );
}
