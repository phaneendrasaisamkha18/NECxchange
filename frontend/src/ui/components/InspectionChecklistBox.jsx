/**
 * @file Pre-OTP dual inspection checklist (seller and buyer sign-off) with summary view.
 * @description Ensures both parties confirm matches photo, working, and no damage before 4-digit OTP entry.
 * @module @necxchange/frontend/ui/components/InspectionChecklistBox
 */

import { useState } from 'react';
import { CheckCircle2, ClipboardCheck } from 'lucide-react';
import { INSPECTION_CHECKS } from '../../lib/constants.js';
import { formatDateTime } from '../../lib/format.js';
import { Button } from './Button.jsx';

/**
 * Checks whether a single party record has all three required inspection checks confirmed.
 * @param {object | null | undefined} side - Party inspection sub-record.
 * @returns {boolean} True when all three checks are ticked and saved.
 */
function hasConfirmedAll(side) {
  return Boolean(side?.matchesPhoto && side?.working && side?.noDamage);
}

/**
 * Renders one party's inspection confirmation box cleanly.
 * @param {object} props - Role title and side confirmation object.
 * @returns {JSX.Element} Party confirmation cell.
 */
function SummaryPartyBox(props) {
  const { label, side } = props;
  const ok = hasConfirmedAll(side);
  return (
    <div className="rounded border border-hairline bg-white p-2.5">
      <div className="font-semibold text-ink">
        {label}: {ok ? 'Confirmed (3/3)' : 'Pending'}
      </div>
      {side?.confirmedAt && (
        <div className="font-mono tabular-nums text-slate">{formatDateTime(side.confirmedAt)}</div>
      )}
    </div>
  );
}

/**
 * Renders a concise read-only verification summary for seller and buyer inspections.
 * @param {object} props - Seller and buyer confirmation states.
 * @returns {JSX.Element} Summary card element.
 */
function ChecklistSummaryView(props) {
  const { sellerSide, buyerSide } = props;
  const bothOk = hasConfirmedAll(sellerSide) && hasConfirmedAll(buyerSide);

  return (
    <div className="space-y-2 rounded-lg border border-hairline bg-paper p-3.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-mono font-semibold uppercase tracking-wider text-ink-2">
          <ClipboardCheck className="h-3.5 w-3.5 text-teal" strokeWidth={1.75} aria-hidden="true" />
          <span>Pre-OTP Physical Inspection Record</span>
        </div>
        {bothOk && (
          <span className="rounded border border-emerald/40 bg-emerald-tint px-2 py-0.5 font-mono font-semibold text-emerald">
            BOTH PARTIES VERIFIED
          </span>
        )}
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <SummaryPartyBox label="Seller" side={sellerSide} />
        <SummaryPartyBox label="Buyer" side={buyerSide} />
      </div>
    </div>
  );
}

/**
 * Renders the three inspection checkbox items and confirmation submit button.
 * @param {object} props - Form checkboxes state, party labels, busy flag, toggle and submit callbacks.
 * @returns {JSX.Element} Checkbox fieldset and button.
 */
function ChecklistInputsGroup(props) {
  const { checkMap, partyLabel, busy, allTicked, onToggle, onConfirm } = props;

  return (
    <>
      <div className="space-y-2">
        {INSPECTION_CHECKS.map((item) => {
          const fieldKey = item.id || item.key;
          return (
            <label
              key={fieldKey}
              className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-lg border border-hairline bg-white px-3 py-2 text-sm text-ink hover:border-navy"
            >
              <input
                type="checkbox"
                checked={Boolean(checkMap.get(fieldKey))}
                onChange={() => onToggle(fieldKey)}
                className="h-4 w-4 rounded border-rule-strong text-navy focus:ring-teal"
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
        Confirm {partyLabel} Inspection
      </Button>
    </>
  );
}

/**
 * Computes checklist header status tag and initial check map outside component render.
 * @param {object | null | undefined} mySide - Caller inspection state.
 * @param {object | null | undefined} counterpartySide - Other party inspection state.
 * @param {string} partyRole - 'seller' or 'buyer'.
 * @returns {object} Labels and confirmation booleans.
 */
function buildChecklistMeta(mySide, counterpartySide, partyRole) {
  const myDone = hasConfirmedAll(mySide);
  const counterDone = hasConfirmedAll(counterpartySide);
  const partyLabel = partyRole === 'seller' ? 'Seller' : 'Buyer';
  const counterLabel = partyRole === 'seller' ? 'Buyer' : 'Seller';
  let statusTag = `${counterLabel}: Pending`;
  if (myDone && counterDone) {
    statusTag = 'READY FOR OTP';
  } else if (counterDone) {
    statusTag = `${counterLabel}: Confirmed`;
  }
  return { myDone, partyLabel, statusTag };
}

/**
 * Renders the interactive checklist container for either seller or buyer during locked meetup.
 * @param {object} props - Checklist fields state, partyRole, busy flag, and submit handler.
 * @returns {JSX.Element} Interactive checklist container.
 */
function ChecklistInteractiveView(props) {
  const { partyRole, mySide, counterpartySide, busy, onSubmit } = props;
  const safeMy = mySide || {};
  const [checks, setChecks] = useState(() => ({
    matchesPhoto: Boolean(safeMy.matchesPhoto),
    working: Boolean(safeMy.working),
    noDamage: Boolean(safeMy.noDamage),
  }));

  const checkMap = new Map(Object.entries(checks));
  const meta = buildChecklistMeta(mySide, counterpartySide, partyRole);
  const allTicked = Boolean(checks.matchesPhoto && checks.working && checks.noDamage);

  const handleToggle = (key) => {
    if (meta.myDone || busy) {
      return;
    }
    setChecks((prev) => ({ ...prev, [key]: !checkMap.get(key) }));
  };

  return (
    <div className="space-y-3 rounded-lg border border-rule-strong bg-paper p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-xs font-semibold uppercase tracking-wider text-navy">
          Step 1 · {meta.partyLabel} Inspection Checklist
        </span>
        <span className="font-mono text-xs text-slate">{meta.statusTag}</span>
      </div>

      {meta.myDone ? (
        <div className="flex items-center gap-2 rounded-lg border border-emerald/40 bg-emerald-tint px-3 py-2 text-xs font-semibold text-emerald">
          <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>
            Your ({meta.partyLabel.toLowerCase()}) inspection is confirmed (
            {formatDateTime(mySide.confirmedAt)}).
          </span>
        </div>
      ) : (
        <ChecklistInputsGroup
          checkMap={checkMap}
          partyLabel={meta.partyLabel}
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
 * Extracts seller and buyer sides cleanly for the interactive checklist role.
 * @param {object | null | undefined} inspection - Listing inspection record.
 * @param {string} partyRole - Current participant role ('seller' or 'buyer').
 * @returns {object} My side and counterparty side snapshots.
 */
function resolveRoleSides(inspection, partyRole) {
  const safe = inspection || {};
  const sellerSide = safe.seller || null;
  const buyerSide = safe.buyer || null;
  if (partyRole === 'seller') {
    return { sellerSide, buyerSide, mySide: sellerSide, counterpartySide: buyerSide };
  }
  return { sellerSide, buyerSide, mySide: buyerSide, counterpartySide: sellerSide };
}

/**
 * Renders either the summary or interactive inspection checklist block for a handover card.
 * @param {object} props - Checklist properties ({ inspection, partyRole, mode, busy, onSubmit }).
 * @returns {JSX.Element} Inspection checklist component.
 */
export function InspectionChecklistBox(props) {
  const partyRole = props.partyRole || 'buyer';
  const mode = props.mode || 'interactive';
  const sides = resolveRoleSides(props.inspection, partyRole);

  if (mode === 'summary') {
    return <ChecklistSummaryView sellerSide={sides.sellerSide} buyerSide={sides.buyerSide} />;
  }

  return (
    <div className="space-y-2.5">
      <ChecklistInteractiveView
        partyRole={partyRole}
        mySide={sides.mySide}
        counterpartySide={sides.counterpartySide}
        busy={Boolean(props.busy)}
        onSubmit={props.onSubmit}
      />
      <ChecklistSummaryView sellerSide={sides.sellerSide} buyerSide={sides.buyerSide} />
    </div>
  );
}
