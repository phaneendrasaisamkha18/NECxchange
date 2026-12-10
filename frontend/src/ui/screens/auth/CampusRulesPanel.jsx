/**
 * @file Concise NEC campus safety and portal governance summary card displayed beside sign-in.
 * @description Uses clean Inter typography with roster verification note and zero demo credentials.
 * @module @necxchange/frontend/ui/screens/auth/CampusRulesPanel
 */

import { ShieldCheck } from 'lucide-react';

const PORTAL_RULES = [
  {
    title: 'Roster-verified NEC Nellore students only',
    description:
      'Accounts match official 12-character Registration IDs with locked department and year metadata.',
  },
  {
    title: 'Separate Male and Female portals enforced server-side',
    description:
      'Listings, queues, and contacts are strictly isolated within your verified campus portal.',
  },
  {
    title: 'In-person inspection and 4-digit OTP handover in campus common zones',
    description:
      'Meet in daytime campus zones (A-Block, B-Block, Library, Canteen) and release the OTP after inspection.',
  },
  {
    title: 'Max 2 active gear requests per student to prevent hoarding',
    description:
      '48-hour lock expiry and automatic queue promotion keep academic essentials moving fairly.',
  },
];

/**
 * Renders the Campus Portal Rules & Safety card for LoginScreen.
 *
 * @returns {JSX.Element} Rules summary card.
 */
export function CampusRulesPanel() {
  return (
    <section
      aria-labelledby="campus-rules-heading"
      className="space-y-4 rounded-lg border border-border bg-card p-6 shadow-card"
    >
      <div className="flex items-center gap-2 border-b border-border pb-3">
        <ShieldCheck
          className="h-4 w-4 shrink-0 text-accent-text"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <h2 id="campus-rules-heading" className="font-display text-lg font-semibold text-ink">
          Campus Portal Rules &amp; Safety
        </h2>
      </div>

      <ul className="space-y-3 text-sm leading-relaxed text-ink-soft">
        {PORTAL_RULES.map((rule) => (
          <li key={rule.title} className="space-y-0.5">
            <div className="font-semibold text-ink">{rule.title}</div>
            <p className="text-sm text-ink-soft">{rule.description}</p>
          </li>
        ))}
      </ul>

      <div className="rounded-lg border border-border bg-canvas p-3.5 text-sm leading-relaxed text-ink-soft">
        Your Registration ID must match the college roster. Contact the NEC office if not listed.
      </div>
    </section>
  );
}
