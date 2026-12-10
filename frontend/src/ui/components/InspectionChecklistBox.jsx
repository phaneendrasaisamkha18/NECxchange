/**
 * @file Pre-OTP buyer-only physical inspection checklist with summary view.
 * @description Requires the locked buyer to confirm all 3 checks before 4-digit OTP handover can complete.
 * @module @necxchange/frontend/ui/components/InspectionChecklistBox
 */

import { useState } from 'react';
import { CheckCircle2, ClipboardCheck } from 'lucide-react';
import { INSPECTION_CHECKS } from '../../lib/constants.js';
import { formatDateTime } from '../../lib/format.js';
import { Button } from './Button.jsx';

function hasConfirmedAll(side) {
  return Boolean(side?.matchesPhoto && side?.working && side?.noDamage);
}

function ChecklistSummaryView(props) {
  const { buyerSide } = props;
  const buyerOk = hasConfirmedAll(buyerSide);

  return (
    <div className="space-y-2 rounded-lg border border-border bg-canvas p-3.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-semibold text-ink">
          <ClipboardCheck
            className="h-3.5 w-3.5 text-accent-text"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span>Buyer Pre-OTP Physical Inspection</span>
        </div>
        {buyerOk ? (
          <span className="rounded border border-emerald bg-emerald-tint px-2 py-0.5 font-semibold text-accent-text">
            Confirmed (3/3)
          </span>
        ) : (
          <span className="rounded border border-border bg-card px-2 py-0.5 font-medium text-ink-soft">
            Pending Buyer Check
          </span>
        )}
      </div>
      {buyerSide?.confirmedAt && (
        <div className="tabular-nums text-ink-soft">
          Verified {formatDateTime(buyerSide.confirmedAt)}
        </div>
      )}
    </div>
  );
}

function ChecklistInputsGroup(props) {
  const { checkMap, busy, allTicked, onToggle, onConfirm } = props;

  return (
    <>
      <div className="space-y-2">
        {INSPECTION_CHECKS.map((item) => {
          const fieldKey = item.id || item.key;
          return (
            <label
              key={fieldKey}
              className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-lg border border-border bg-card px-3 py-2 text-sm text-ink hover:border-ink"
            >
              <input
                type="checkbox"
                checked={Boolean(checkMap.get(fieldKey))}
                onChange={() => onToggle(fieldKey)}
                className="h-4 w-4 rounded border-rule-strong text-ink focus:ring-accent-text"
              />
              <span>{item.label}</span>
            </label>
          );
        })}
      </div>

      <Button
        variant="primary"
        size="sm"
        fullWidth
        loading={busy}
        disabled={!allTicked}
        onClick={onConfirm}
      >
        Confirm Buyer Inspection
      </Button>
    </>
  );
}

function ChecklistInteractiveView(props) {
  const { buyerSide, busy, onSubmit } = props;
  const safeBuyer = buyerSide || {};
  const [checks, setChecks] = useState(() => ({
    matchesPhoto: Boolean(safeBuyer.matchesPhoto),
    working: Boolean(safeBuyer.working),
    noDamage: Boolean(safeBuyer.noDamage),
  }));

  const checkMap = new Map(Object.entries(checks));
  const buyerDone = hasConfirmedAll(buyerSide);
  const allTicked = Boolean(checks.matchesPhoto && checks.working && checks.noDamage);

  const handleToggle = (key) => {
    if (buyerDone || busy) {
      return;
    }
    setChecks((prev) => ({ ...prev, [key]: !checkMap.get(key) }));
  };

  return (
    <div className="space-y-3 rounded-lg border border-border bg-canvas p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-ink">
          Step 1 · Buyer Inspection Checklist (3 points)
        </span>
        <span className="text-xs font-medium text-accent-text">
          {buyerDone ? 'Ready for OTP' : 'Buyer confirmation required'}
        </span>
      </div>

      {buyerDone ? (
        <div className="flex items-center gap-2 rounded-lg border border-emerald bg-emerald-tint px-3 py-2 text-xs font-semibold text-accent-text">
          <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>
            Buyer inspection confirmed ({formatDateTime(buyerSide.confirmedAt)}). Your 4-digit OTP
            is unlocked once initiated.
          </span>
        </div>
      ) : (
        <ChecklistInputsGroup
          checkMap={checkMap}
          busy={busy}
          allTicked={allTicked}
          onToggle={handleToggle}
          onConfirm={() => onSubmit(checks)}
        />
      )}
    </div>
  );
}

/**
 * Renders either the summary or interactive buyer-only inspection checklist block.
 *
 * @param {object} props - Checklist properties ({ inspection, mode, busy, onSubmit }).
 * @returns {JSX.Element} Inspection checklist component.
 */
export function InspectionChecklistBox(props) {
  const mode = props.mode || 'interactive';
  const buyerSide = props.inspection?.buyer || null;

  if (mode === 'summary') {
    return <ChecklistSummaryView buyerSide={buyerSide} />;
  }

  return (
    <ChecklistInteractiveView
      buyerSide={buyerSide}
      busy={Boolean(props.busy)}
      onSubmit={props.onSubmit}
    />
  );
}
