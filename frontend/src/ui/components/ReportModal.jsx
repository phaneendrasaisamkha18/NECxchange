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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F223A]/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
    >
      <div className="card-surface w-full max-w-md p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="w-5 h-5 text-[#B91C1C]" strokeWidth={1.75} aria-hidden="true" />
            <div>
              <h2 id="report-modal-title" className="font-serif text-lg font-semibold text-[#18181B]">
                Report Safety or Conduct Issue
              </h2>
              <p className="text-xs text-[#475569]">
                Submitted directly to NEC Faculty / Anti-Ragging Committee
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report form"
            className="text-[#475569] hover:text-[#18181B] p-1 rounded"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="card-stone p-3 text-xs space-y-1">
          <p className="text-[#475569]">
            <span className="font-semibold text-[#18181B]">Item:</span> {listing.itemName}
          </p>
          <p className="text-[#475569]">
            <span className="font-semibold text-[#18181B]">Reported Student:</span>{' '}
            {targetUser.name}{' '}
            <span className="font-mono">
              ({targetUser.regId}
              {targetUser.hallTicketNo ? ` / HT: ${targetUser.hallTicketNo}` : ''})
            </span>
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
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
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#DCD9D0]">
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
