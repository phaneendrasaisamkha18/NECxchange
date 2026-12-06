import React, { useState } from 'react';
import { CheckCircle2, ClipboardCheck, Clock } from 'lucide-react';
import { INSPECTION_CHECKS } from '../../lib/constants';
import { formatDateTime } from '../../lib/format';
import { Button } from './Button';

function isSideConfirmed(side) {
  return Boolean(side && side.matchesPhoto && side.working && side.noDamage && side.confirmedAt);
}

export function InspectionChecklistBox({
  inspection,
  partyRole = 'buyer',
  mode = 'interactive',
  busy = false,
  onSubmit,
}) {
  const sellerConfirmed = isSideConfirmed(inspection?.seller);
  const buyerConfirmed = isSideConfirmed(inspection?.buyer);
  const bothConfirmed = sellerConfirmed && buyerConfirmed;
  const mySide = partyRole === 'seller' ? inspection?.seller : inspection?.buyer;
  const myConfirmed = isSideConfirmed(mySide);

  const [checks, setChecks] = useState({
    matchesPhoto: Boolean(mySide?.matchesPhoto),
    working: Boolean(mySide?.working),
    noDamage: Boolean(mySide?.noDamage),
  });
  const [localError, setLocalError] = useState('');

  const allChecked = checks.matchesPhoto && checks.working && checks.noDamage;

  const handleToggle = (id) => {
    setLocalError('');
    setChecks((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleConfirm = (e) => {
    e.preventDefault();
    if (!allChecked) {
      setLocalError('Tick all 3 inspection items before confirming.');
      return;
    }
    setLocalError('');
    onSubmit?.(checks);
  };

  if (mode === 'summary') {
    return (
      <div className="space-y-3 border-t border-hairline pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 font-mono text-xs font-medium uppercase tracking-[0.08em] text-emerald">
            <ClipboardCheck className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Pre-OTP Inspection Summary</span>
          </div>
          <span className="font-mono text-xs font-medium uppercase tracking-[0.08em] text-emerald">
            {bothConfirmed ? 'BOTH PARTIES VERIFIED' : 'INSPECTION RECORDED'}
          </span>
        </div>

        <dl className="divide-y divide-hairline border-y border-hairline text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <dt className="font-medium text-ink">
              Seller Check: {sellerConfirmed ? 'Passed' : 'Not recorded'}
            </dt>
            <dd className="font-mono text-xs text-slate">
              {inspection?.seller?.confirmedAt
                ? `Matches photo · Working · No damage (${formatDateTime(inspection.seller.confirmedAt)})`
                : 'Matches photo · Working · No damage'}
            </dd>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <dt className="font-medium text-ink">
              Buyer Check: {buyerConfirmed ? 'Passed' : 'Not recorded'}
            </dt>
            <dd className="font-mono text-xs text-slate">
              {inspection?.buyer?.confirmedAt
                ? `Matches photo · Working · No damage (${formatDateTime(inspection.buyer.confirmedAt)})`
                : 'Matches photo · Working · No damage'}
            </dd>
          </div>
        </dl>
      </div>
    );
  }

  return (
    <div className="space-y-3 border-t border-hairline pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink">
          <ClipboardCheck className="h-4 w-4 text-navy" strokeWidth={1.75} aria-hidden="true" />
          <span>Pre-OTP Inspection Checklist (Required for Both Parties)</span>
        </div>
        <span
          className={`font-mono text-xs font-medium uppercase tracking-[0.08em] ${
            bothConfirmed ? 'text-emerald' : 'text-slate'
          }`}
        >
          {bothConfirmed ? 'READY FOR OTP' : 'REQUIRED BEFORE OTP'}
        </span>
      </div>

      <dl className="divide-y divide-hairline border-y border-hairline text-sm">
        <div className="flex items-center justify-between gap-2 py-2">
          <dt className="font-medium text-ink">Seller Check</dt>
          <dd>
            {sellerConfirmed ? (
              <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-emerald">
                <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                {formatDateTime(inspection.seller.confirmedAt)}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 font-mono text-xs text-amber">
                <Clock className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                Pending
              </span>
            )}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-2 py-2">
          <dt className="font-medium text-ink">Buyer Check</dt>
          <dd>
            {buyerConfirmed ? (
              <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-emerald">
                <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                {formatDateTime(inspection.buyer.confirmedAt)}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 font-mono text-xs text-amber">
                <Clock className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                Pending
              </span>
            )}
          </dd>
        </div>
      </dl>

      {myConfirmed ? (
        <div className="flex items-center gap-2 border-l-2 border-emerald pl-3 text-sm font-medium text-emerald">
          <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>
            Your ({partyRole}) inspection is confirmed ({formatDateTime(mySide.confirmedAt)}).
            {!bothConfirmed
              ? ' Waiting for counterparty confirmation before OTP verification.'
              : ''}
          </span>
        </div>
      ) : (
        <form onSubmit={handleConfirm} className="space-y-3">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {INSPECTION_CHECKS.map((item) => (
              <label
                key={item.id}
                className="flex cursor-pointer items-center gap-2 py-1 text-sm font-medium text-ink"
              >
                <input
                  type="checkbox"
                  checked={checks[item.id]}
                  onChange={() => handleToggle(item.id)}
                  className="h-4 w-4 rounded border-slate-muted accent-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>
          {localError && (
            <p role="alert" className="text-sm font-medium text-crimson">
              {localError}
            </p>
          )}
          <Button type="submit" variant="secondary" size="sm" fullWidth loading={busy}>
            Confirm {partyRole === 'seller' ? 'Seller' : 'Buyer'} Inspection
          </Button>
        </form>
      )}
    </div>
  );
}
