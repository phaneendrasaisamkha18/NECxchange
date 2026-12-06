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
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {TRUST_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <div key={item.title} className="card-surface flex items-center gap-3 px-4 py-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E4E1D8] bg-[#F2F0EA] text-[#163052]">
              <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-[#18181B]">{item.title}</div>
              <div className="truncate text-xs text-[#475569]">{item.subtitle}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
