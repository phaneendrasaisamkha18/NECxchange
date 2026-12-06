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
      <div className="space-y-2.5 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#15803D]">
            <ClipboardCheck className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Pre-OTP Inspection Summary</span>
          </div>
          <span className="font-mono text-[10px] font-semibold text-[#15803D]">
            {bothConfirmed ? 'BOTH PARTIES VERIFIED' : 'INSPECTION RECORDED'}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
          <div className="space-y-1 rounded border border-[#BBF7D0] bg-white p-2.5">
            <div className="font-semibold text-[#18181B]">
              Seller Check: {sellerConfirmed ? 'Passed' : 'Not recorded'}
            </div>
            <div className="font-mono text-[10px] text-[#475569]">
              Matches photo · Working · No damage
            </div>
            {inspection?.seller?.confirmedAt && (
              <div className="font-mono text-[10px] tabular-nums text-[#15803D]">
                Confirmed {formatDateTime(inspection.seller.confirmedAt)}
              </div>
            )}
          </div>

          <div className="space-y-1 rounded border border-[#BBF7D0] bg-white p-2.5">
            <div className="font-semibold text-[#18181B]">
              Buyer Check: {buyerConfirmed ? 'Passed' : 'Not recorded'}
            </div>
            <div className="font-mono text-[10px] text-[#475569]">
              Matches photo · Working · No damage
            </div>
            {inspection?.buyer?.confirmedAt && (
              <div className="font-mono text-[10px] tabular-nums text-[#15803D]">
                Confirmed {formatDateTime(inspection.buyer.confirmedAt)}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="card-stone space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#18181B]">
          <ClipboardCheck
            className="h-4 w-4 text-[#163052]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span>Pre-OTP Inspection Checklist (Required for Both Parties)</span>
        </div>
        <span
          className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${
            bothConfirmed
              ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
              : 'border-[#DCD9D0] bg-white text-[#475569]'
          }`}
        >
          {bothConfirmed ? 'READY FOR OTP' : 'REQUIRED BEFORE OTP'}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
        <div className="flex items-center justify-between gap-2 rounded border border-[#DCD9D0] bg-white px-3 py-2">
          <span className="font-semibold text-[#18181B]">Seller Check</span>
          {sellerConfirmed ? (
            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold tabular-nums text-[#15803D]">
              <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              {formatDateTime(inspection.seller.confirmedAt)}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#92400E]">
              <Clock className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
              Pending
            </span>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 rounded border border-[#DCD9D0] bg-white px-3 py-2">
          <span className="font-semibold text-[#18181B]">Buyer Check</span>
          {buyerConfirmed ? (
            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold tabular-nums text-[#15803D]">
              <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              {formatDateTime(inspection.buyer.confirmedAt)}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#92400E]">
              <Clock className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
              Pending
            </span>
          )}
        </div>
      </div>

      {myConfirmed ? (
        <div className="flex items-center gap-2 rounded border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2 text-xs font-medium text-[#15803D]">
          <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>
            Your ({partyRole}) inspection is confirmed ({formatDateTime(mySide.confirmedAt)}).
            {!bothConfirmed
              ? ' Waiting for counterparty confirmation before OTP verification.'
              : ''}
          </span>
        </div>
      ) : (
        <form onSubmit={handleConfirm} className="space-y-2.5">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {INSPECTION_CHECKS.map((item) => (
              <label
                key={item.id}
                className="flex cursor-pointer items-center gap-2 rounded border border-[#DCD9D0] bg-white px-3 py-2 text-xs font-medium text-[#18181B] hover:border-[#163052]"
              >
                <input
                  type="checkbox"
                  checked={checks[item.id]}
                  onChange={() => handleToggle(item.id)}
                  className="h-4 w-4 rounded border-[#DCD9D0] text-[#163052] focus:ring-[#163052]"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>
          {localError && (
            <p role="alert" className="text-xs font-medium text-[#B91C1C]">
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
