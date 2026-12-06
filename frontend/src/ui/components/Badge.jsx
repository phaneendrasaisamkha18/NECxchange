import React from 'react';

const BADGE_STYLES = {
  Available: 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]',
  'Fixed/Locked': 'bg-[#FEFCE8] text-[#92400E] border-[#FDE68A]',
  Sold: 'bg-[#EFF3F8] text-[#163052] border-[#CBD5E1]',
  Donated: 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]',
  Removed: 'bg-[#F2F0EA] text-[#475569] border-[#DCD9D0]',
  Suspended: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
  High: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
  Medium: 'bg-[#FEFCE8] text-[#92400E] border-[#FDE68A]',
  Open: 'bg-[#FEFCE8] text-[#92400E] border-[#FDE68A]',
  Resolved: 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]',
  pending: 'bg-[#F2F0EA] text-[#475569] border-[#DCD9D0]',
  locked: 'bg-[#FEFCE8] text-[#92400E] border-[#FDE68A]',
  completed: 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]',
  cancelled: 'bg-[#F2F0EA] text-[#475569] border-[#DCD9D0]',
  rejected: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
  expired: 'bg-[#F2F0EA] text-[#475569] border-[#DCD9D0]',
  Sell: 'bg-[#EFF3F8] text-[#163052] border-[#CBD5E1]',
  Donate: 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]',
};

const DOT_COLORS = {
  Available: 'bg-[#15803D]',
  'Fixed/Locked': 'bg-[#92400E]',
  High: 'bg-[#B91C1C]',
  Suspended: 'bg-[#B91C1C]',
  locked: 'bg-[#92400E]',
  Open: 'bg-[#92400E]',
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
  const style = BADGE_STYLES[status] || 'bg-[#F2F0EA] text-[#475569] border-[#DCD9D0]';
  const text = label || LABELS[status] || status;
  const dotColor = DOT_COLORS[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${style} ${className}`}
    >
      {dotColor && <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} aria-hidden="true" />}
      <span>{text}</span>
    </span>
  );
}
