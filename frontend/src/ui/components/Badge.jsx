import React from 'react';

const BADGE_STYLES = {
  Available: 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]',
  'Fixed/Locked': 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]',
  Sold: 'bg-[#EEF6F8] text-[#0F4C5C] border-[#CBD5E1]',
  Donated: 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]',
  Removed: 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]',
  Suspended: 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]',
  High: 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]',
  Medium: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]',
  Open: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]',
  Resolved: 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]',
  pending: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]',
  locked: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]',
  completed: 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]',
  cancelled: 'bg-[#F1F5F9] text-[#64748B] border-[#E2E8F0]',
  rejected: 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]',
  Sell: 'bg-[#EEF6F8] text-[#0F4C5C] border-[#CBD5E1]',
  Donate: 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]',
};

const DOT_COLORS = {
  Available: 'bg-[#15803D]',
  'Fixed/Locked': 'bg-[#D97706]',
  High: 'bg-[#B91C1C]',
  Suspended: 'bg-[#B91C1C]',
  locked: 'bg-[#D97706]',
};

const LABELS = {
  pending: 'In Queue',
  locked: 'Fixed / Locked',
  completed: 'Completed',
  cancelled: 'Cancelled',
  rejected: 'Passed',
};

export function Badge({ status, label, className = '' }) {
  const style = BADGE_STYLES[status] || 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]';
  const text = label || LABELS[status] || status;
  const dotColor = DOT_COLORS[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-semibold border whitespace-nowrap ${style} ${className}`}
    >
      {dotColor && <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} aria-hidden="true" />}
      <span>{text}</span>
    </span>
  );
}
