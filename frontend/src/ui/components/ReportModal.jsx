/**
 * @file Accessible Anti-Ragging & Exchange Misconduct report modal dialog.
 * @description Validates reason + minimum detail length and announces errors clearly via FormField alerts.
 * @module @necxchange/frontend/ui/components/ReportModal
 */

import { useEffect, useState } from 'react';
import { ShieldAlert, X } from 'lucide-react';
import {
  REPORT_DETAILS_MIN_LEN,
  REPORT_REASONS,
  REPORT_TEXTAREA_ROWS,
} from '../../lib/constants.js';
import { Button } from './Button.jsx';
import { FormField, SelectInput, TextAreaInput } from './FormField.jsx';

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
          <h2 id="report-modal-title" className="font-serif text-xl font-semibold text-ink">
            Report Campus Issue
          </h2>
          <p className="text-xs text-slate">
            Anti-Ragging &amp; Integrity Review · Reg ID{' '}
            <span className="font-mono font-medium text-ink">{regId}</span>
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

/**
 * Renders a modal dialog for submitting a campus safety/misconduct report.
 * @param {object} props - Modal state, target user, listing, loading/error state, and callbacks.
 * @returns {JSX.Element | null} Accessible modal dialog or null when closed.
 */
export function ReportModal(props) {
  const { open, targetUser, listing, loading, error, onSubmit, onClose } = props;
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');
  const [localError, setLocalError] = useState('');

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

  if (!open || !targetUser || !listing) {
    return null;
  }

  const handleFormSubmit = async (event) => {
    event.preventDefault();
    if (details.trim().length < REPORT_DETAILS_MIN_LEN) {
      setLocalError(
        `Please describe what happened (at least ${REPORT_DETAILS_MIN_LEN} characters).`
      );
      return;
    }
    setLocalError('');
    await onSubmit({
      listingId: listing.id,
      reportedUserId: targetUser.id,
      reason,
      details: details.trim(),
    });
  };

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
          reason={reason}
          details={details}
          displayError={localError || error}
          loading={loading}
          onReasonChange={setReason}
          onDetailsChange={setDetails}
          onSubmit={handleFormSubmit}
          onClose={onClose}
        />
      </div>
    </div>
  );
}
