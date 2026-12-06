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
    <div className="grid grid-cols-1 divide-y divide-hairline border-y border-hairline sm:grid-cols-3 sm:divide-x sm:divide-y-0">
      {TRUST_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <div key={item.title} className="flex items-start gap-3 py-3 sm:px-4 sm:first:pl-0">
            <Icon
              className="mt-1 h-4 w-4 shrink-0 text-navy"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <div className="text-sm font-semibold text-ink">{item.title}</div>
              <div className="text-sm text-slate-muted">{item.subtitle}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
