import React from 'react';
import { Lock, KeyRound, Leaf } from 'lucide-react';

const TRUST_ITEMS = [
  {
    title: 'Gender-Scoped Portals',
    subtitle: 'Private seller contact until locked',
    icon: Lock,
  },
  {
    title: 'FIFO Queue & 4-Digit OTP',
    subtitle: 'Verified in-person campus handover',
    icon: KeyRound,
  },
  {
    title: 'Zero-Rupee Donation Box',
    subtitle: 'Campus reuse & anti-ragging monitored',
    icon: Leaf,
  },
];

export function PortalTrustStrip() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      {TRUST_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <div
            key={item.title}
            className="card-surface px-4 py-3 flex items-center gap-3"
          >
            <div className="w-8 h-8 rounded-lg bg-[#F2F0EA] border border-[#E4E1D8] text-[#163052] flex items-center justify-center shrink-0">
              <Icon className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#18181B] truncate">{item.title}</div>
              <div className="text-xs text-[#475569] truncate">{item.subtitle}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
