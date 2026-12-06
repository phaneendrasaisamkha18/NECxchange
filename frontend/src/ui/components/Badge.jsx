import React from 'react';

const BADGE_STYLES = {
  Available: 'bg-emerald-tint text-emerald border-emerald',
  'Fixed/Locked': 'bg-amber-tint text-amber border-amber',
  Sold: 'bg-paper text-navy border-navy',
  Donated: 'bg-emerald-tint text-emerald border-emerald',
  Removed: 'bg-paper text-slate border-slate-muted',
  Suspended: 'bg-crimson-tint text-crimson border-crimson',
  High: 'bg-crimson-tint text-crimson border-crimson',
  Medium: 'bg-amber-tint text-amber border-amber',
  Open: 'bg-amber-tint text-amber border-amber',
  Resolved: 'bg-emerald-tint text-emerald border-emerald',
  pending: 'bg-paper text-slate border-slate-muted',
  locked: 'bg-amber-tint text-amber border-amber',
  completed: 'bg-emerald-tint text-emerald border-emerald',
  cancelled: 'bg-paper text-slate border-slate-muted',
  rejected: 'bg-crimson-tint text-crimson border-crimson',
  expired: 'bg-paper text-slate border-slate-muted',
  Sell: 'bg-paper text-navy border-navy',
  Donate: 'bg-emerald-tint text-emerald border-emerald',
};

const DOT_COLORS = {
  Available: 'bg-emerald',
  'Fixed/Locked': 'bg-amber',
  High: 'bg-crimson',
  Suspended: 'bg-crimson',
  locked: 'bg-amber',
  Open: 'bg-amber',
};

const LABELS = {
  Available: 'OPEN',
  'Fixed/Locked': 'LOCKED',
  Sold: 'SOLD',
  Donated: 'DONATED',
  Removed: 'REMOVED',
  Suspended: 'SUSPENDED',
  High: 'HIGH URGENCY',
  Medium: 'MEDIUM URGENCY',
  Open: 'OPEN',
  Resolved: 'RESOLVED',
  pending: 'QUEUED',
  locked: 'SELLER LOCK',
  completed: 'DONE',
  cancelled: 'CANCELLED',
  rejected: 'PASSED',
  expired: 'TIMED OUT',
  Sell: 'PAID',
  Donate: '₹0 FREE',
};

export function Badge({ status, label, className = '' }) {
  const style = BADGE_STYLES[status] || 'bg-paper text-slate border-slate-muted';
  const text = label || LABELS[status] || status;
  const dotColor = DOT_COLORS[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded border px-2 py-0.5 font-mono text-xs font-medium uppercase tracking-[0.08em] ${style} ${className}`}
    >
      {dotColor && <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} aria-hidden="true" />}
      <span>{text}</span>
    </span>
  );
}
