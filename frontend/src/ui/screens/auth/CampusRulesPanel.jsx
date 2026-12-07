/**
 * @file Collapsible campus governance and demo credential reference panel on Login screen.
 * @description Summarizes 1st-year limits, senior Hall Ticket checks, FIFO OTP, and prototype credentials.
 * @module @necxchange/frontend/ui/screens/auth/CampusRulesPanel
 */

import { useState } from 'react';
import { ChevronDown, ChevronUp, Info } from 'lucide-react';
import { ADMIN_DEMO_PIN } from '../../../lib/constants.js';

const PORTAL_RULES = [
  {
    title: '1st Year Access',
    body: "Browse & request with Reg'd ID only (max 2 active queue slots).",
  },
  {
    title: '2nd–4th Year Sellers',
    body: "Sell or ₹0 Donate gear using Reg'd ID + Hall Ticket verification.",
  },
  {
    title: 'FIFO & 4-Digit OTP',
    body: 'Strict #1 seller lock; 3 wrong OTPs enforce a 7-day request block.',
  },
  {
    title: 'Anti-Ragging Oversight',
    body: 'Safety reports route to Faculty Admin with 2-month suspension powers.',
  },
];

/**
 * Renders campus portal safety rules and toggleable prototype credential strip.
 * @returns {JSX.Element} Rules summary card.
 */
export function CampusRulesPanel() {
  const [showCreds, setShowCreds] = useState(false);

  return (
    <section className="card-surface space-y-3 p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-ink">
          <Info className="h-4 w-4 shrink-0 text-navy" strokeWidth={1.75} aria-hidden="true" />
          <span>Campus Portal &amp; Demo Rules</span>
        </div>
        <button
          type="button"
          onClick={() => setShowCreds((prev) => !prev)}
          className="inline-flex min-h-[44px] items-center gap-1 rounded border border-rule-strong bg-paper px-2.5 py-1 font-mono text-xs font-medium text-navy hover:bg-vellum focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
          aria-expanded={showCreds}
        >
          <span>Prototype Demo Credentials</span>
          {showCreds ? (
            <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          )}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-2.5 text-sm sm:grid-cols-2">
        {PORTAL_RULES.map((rule) => (
          <div key={rule.title} className="card-stone space-y-1 p-3">
            <div className="font-mono text-xs font-medium uppercase tracking-wider text-navy">
              {rule.title}
            </div>
            <p className="leading-relaxed text-slate">{rule.body}</p>
          </div>
        ))}
      </div>

      {showCreds && (
        <div className="card-stone flex flex-wrap items-center justify-between gap-2 p-3 text-sm text-ink">
          <div>
            <span className="font-semibold">Student Passkey:</span>{' '}
            <code className="rounded border border-hairline bg-white px-1.5 py-0.5 font-mono font-medium">
              nec123
            </code>
          </div>
          <div>
            <span className="font-semibold">Faculty Admin PIN:</span>{' '}
            <code className="rounded border border-hairline bg-white px-1.5 py-0.5 font-mono font-medium">
              {ADMIN_DEMO_PIN}
            </code>
          </div>
        </div>
      )}
    </section>
  );
}
