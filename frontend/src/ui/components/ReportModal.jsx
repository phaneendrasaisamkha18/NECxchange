import React, { useState } from 'react';
import { X, ShieldAlert } from 'lucide-react';
import { REPORT_REASONS } from '../../lib/constants';
import { Button } from './Button';
import { SelectInput, TextAreaInput } from './FormField';

export function ReportModal({ open, targetUser, listing, loading, error, onSubmit, onClose }) {
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');
  const [localError, setLocalError] = useState('');

  if (!open || !targetUser || !listing) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!reason) {
      setLocalError('Please select a reason.');
      return;
    }
    if (!details.trim() || details.trim().length < 10) {
      setLocalError('Please describe what happened (at least 10 characters).');
      return;
    }
    setLocalError('');
    onSubmit({
      listingId: listing.id,
      reportedUserId: targetUser.id,
      reason,
      details: details.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
    >
      <div className="w-full max-w-md space-y-4 rounded-lg border border-rule-strong bg-white p-6 shadow-card">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <ShieldAlert
              className="mt-0.5 h-5 w-5 shrink-0 text-crimson"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <div>
              <h2 id="report-modal-title" className="font-serif text-xl font-semibold text-ink">
                Report Safety or Conduct Issue
              </h2>
              <p className="text-sm text-slate-muted">
                Submitted directly to NEC Faculty / Anti-Ragging Committee
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report form"
            className="rounded p-1 text-slate hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <dl className="divide-y divide-hairline border-y border-hairline text-sm">
          <div className="flex items-center justify-between gap-3 py-2">
            <dt className="text-slate">Item</dt>
            <dd className="text-right font-medium text-ink">{listing.itemName}</dd>
          </div>
          <div className="flex items-center justify-between gap-3 py-2">
            <dt className="text-slate">Reported Student</dt>
            <dd className="text-right font-medium text-ink">
              {targetUser.name}{' '}
              <span className="font-mono text-xs text-slate">
                ({targetUser.regId}
                {targetUser.hallTicketNo ? ` / HT: ${targetUser.hallTicketNo}` : ''})
              </span>
            </dd>
          </div>
        </dl>

        <form onSubmit={handleSubmit} className="space-y-4">
          <SelectInput
            id="report-reason"
            label="Reason"
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            options={REPORT_REASONS}
          />
          <TextAreaInput
            id="report-details"
            label="Details"
            required
            rows={4}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="Describe what happened. Reports citing threats, ragging, or coercion are tagged HIGH urgency."
            error={localError || error}
          />
          <div className="flex items-center justify-end gap-2 border-t border-hairline pt-4">
            <Button variant="secondary" size="sm" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" size="sm" loading={loading}>
              Submit Report
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
