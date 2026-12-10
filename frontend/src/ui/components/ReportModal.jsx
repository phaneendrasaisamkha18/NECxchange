/**
 * @file Accessible Anti-Ragging & Exchange Misconduct report modal dialog.
 * @description Validates reason + minimum detail length and announces errors clearly via FormField alerts.
 * @module @necxchange/frontend/ui/components/ReportModal
 */

import { useEffect, useRef, useState } from 'react';
import { ShieldAlert, ShieldCheck, X } from 'lucide-react';
import { generateUuid } from '../../lib/clock.js';
import {
  REPORT_DETAILS_MIN_LEN,
  REPORT_REASONS,
  REPORT_TEXTAREA_ROWS,
} from '../../lib/constants.js';
import { clearFormDraft, readFormDraft, writeFormDraft } from '../../lib/drafts.js';
import { maskIdentityCode } from '../../lib/format.js';
import { Button } from './Button.jsx';
import { FormField, SelectInput, TextAreaInput } from './FormField.jsx';
import { IdText } from './IdText.jsx';

/**
 * Renders the modal header strip with anti-ragging title and close button.
 * @param {object} props - Reported user registration info and close callback.
 * @returns {JSX.Element} Modal header block.
 */
function ReportModalHeader(props) {
  const { regId, onClose } = props;

  return (
    <div className="flex items-start justify-between gap-3 border-b border-hairline pb-3">
      <div className="flex items-center gap-2.5">
        <ShieldAlert className="h-5 w-5 text-crimson" strokeWidth={1.75} aria-hidden="true" />
        <div>
          <h2 id="report-modal-title" className="font-display text-xl font-semibold text-ink">
            Report Campus Issue
          </h2>
          <p className="text-xs text-ink-soft">
            Anti-Ragging &amp; Integrity Review · Reg ID{' '}
            <IdText className="font-semibold text-ink">{maskIdentityCode(regId)}</IdText>
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close report modal"
        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate hover:bg-paper hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
      >
        <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
      </button>
    </div>
  );
}

/**
 * Renders the safety report form body with reason selection and details input.
 * @param {object} props - Form state, validation/server error, busy flag, and callbacks.
 * @returns {JSX.Element} Modal form element.
 */
function ReportModalForm(props) {
  const {
    reason,
    details,
    displayError,
    loading,
    onReasonChange,
    onDetailsChange,
    onSubmit,
    onClose,
  } = props;

  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-4">
      <FormField id="report-reason" label="Reason Category" required>
        <SelectInput
          id="report-reason"
          value={reason}
          onChange={(event) => onReasonChange(event.target.value)}
        >
          {REPORT_REASONS.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </SelectInput>
      </FormField>

      <FormField
        id="report-details"
        label="Incident Details"
        required
        error={displayError}
        helper={`Include campus block, timing, and specifics (min ${REPORT_DETAILS_MIN_LEN} chars).`}
      >
        <TextAreaInput
          id="report-details"
          rows={REPORT_TEXTAREA_ROWS}
          value={details}
          error={displayError}
          onChange={(event) => onDetailsChange(event.target.value)}
          placeholder="Explain clearly so NEC faculty can audit the handover..."
        />
      </FormField>

      <div className="flex items-start gap-2 rounded-lg border border-teal/30 bg-paper p-2.5 text-xs text-ink-2">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal" aria-hidden="true" />
        <span>
          <strong>Confidential Zero-Ragging Guarantee:</strong> Reported students are never notified
          that a report exists or who filed it.
        </span>
      </div>

      <div className="flex flex-wrap justify-end gap-2 border-t border-hairline pt-3">
        <Button variant="secondary" disabled={loading} onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="danger" loading={loading}>
          Submit Safety Report
        </Button>
      </div>
    </form>
  );
}

function useReportModalEffects({ open, loading, onClose, draftKey, reason, details }) {
  useEffect(() => {
    if (draftKey && (details || reason !== REPORT_REASONS[0])) {
      writeFormDraft(draftKey, { reason, details });
    }
  }, [draftKey, reason, details]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !loading) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, loading, onClose]);
}

function useReportModalController({ open, listing, loading, error, onSubmit, onClose }) {
  const draftKey = listing ? `report:${listing.id}` : '';
  const initialDraft = draftKey ? readFormDraft(draftKey) : null;
  const [reason, setReason] = useState(initialDraft?.reason || REPORT_REASONS[0]);
  const [details, setDetails] = useState(initialDraft?.details || '');
  const [localError, setLocalError] = useState('');
  const idemKeyRef = useRef(generateUuid());

  useReportModalEffects({ open, loading, onClose, draftKey, reason, details });

  const handleFormSubmit = async (event) => {
    event.preventDefault();
    if (details.trim().length < REPORT_DETAILS_MIN_LEN) {
      setLocalError(
        `Please describe what happened (at least ${REPORT_DETAILS_MIN_LEN} characters).`
      );
      return;
    }
    setLocalError('');
    try {
      await onSubmit({
        listingId: listing.id,
        reportedUserId: listing.targetUserId,
        reason,
        details: details.trim(),
        idempotencyKey: idemKeyRef.current,
      });
      if (draftKey) {
        clearFormDraft(draftKey);
      }
    } finally {
      idemKeyRef.current = generateUuid();
    }
  };

  return {
    reason,
    setReason,
    details,
    setDetails,
    displayError: localError || error,
    handleFormSubmit,
  };
}

/**
 * Renders a modal dialog for submitting a campus safety/misconduct report.
 * @param {object} props - Modal state, target user, listing, loading/error state, and callbacks.
 * @returns {JSX.Element | null} Accessible modal dialog or null when closed.
 */
export function ReportModal(props) {
  const { open, targetUser, listing, loading, error, onSubmit, onClose } = props;
  const ctrl = useReportModalController({
    open,
    listing: listing ? { ...listing, targetUserId: targetUser?.id } : null,
    loading,
    error,
    onSubmit,
    onClose,
  });

  if (!open || !targetUser || !listing) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
    >
      <div className="w-full max-w-lg rounded-xl border border-rule-strong bg-white p-5 shadow-lg sm:p-6">
        <ReportModalHeader regId={targetUser.regId} onClose={onClose} />
        <ReportModalForm
          reason={ctrl.reason}
          details={ctrl.details}
          displayError={ctrl.displayError}
          loading={loading}
          onReasonChange={ctrl.setReason}
          onDetailsChange={ctrl.setDetails}
          onSubmit={ctrl.handleFormSubmit}
          onClose={onClose}
        />
      </div>
    </div>
  );
}
