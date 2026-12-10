/**
 * @file Compact authenticated student portal context line (`Male Portal · CSE · 2nd Year`).
 * @description Displays isolated portal, branch, and academic year strictly from active student session data.
 * @module @necxchange/frontend/ui/components/PortalContextLine
 */

import { ShieldCheck } from 'lucide-react';

/**
 * Renders the single-line campus portal scope summary above authenticated student views.
 *
 * @param {{ user: { gender?: string, branch?: string, year?: string }|null }} props - Active student session user.
 * @returns {JSX.Element|null} Clean context indicator line or null when signed out.
 */
export function PortalContextLine(props) {
  const { user } = props;
  if (!user) {
    return null;
  }
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-border bg-card px-4 py-2 text-sm text-ink-soft">
      <ShieldCheck
        className="h-4 w-4 shrink-0 text-accent-fill"
        strokeWidth={1.75}
        aria-hidden="true"
      />
      <span className="font-medium text-ink">{user.gender} Portal</span>
      <span aria-hidden="true">·</span>
      <span>{user.branch}</span>
      <span aria-hidden="true">·</span>
      <span>{user.year} Year</span>
    </div>
  );
}
