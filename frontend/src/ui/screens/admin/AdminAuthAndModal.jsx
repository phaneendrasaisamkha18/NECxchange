/**
 * @file Faculty PIN unlock gate and mandatory-note disciplinary modal for AdminPortalScreen.
 * @description Enforces non-empty written faculty notes on every Resolve or 2-Month Suspend action.
 * @module @necxchange/frontend/ui/screens/admin/AdminAuthAndModal
 */

import { Link } from 'react-router-dom';
import { ArrowLeft, Ban, CheckCircle2, ShieldCheck, X } from 'lucide-react';
import { ADMIN_DEMO_PIN, REPORT_TEXTAREA_ROWS } from '../../../lib/constants.js';
import { Button } from '../../components/Button.jsx';
import { TextAreaInput, TextInput } from '../../components/FormField.jsx';

/**
 * Renders the Faculty / Anti-Ragging PIN access gate before governance views load.
 * @param {object} props - PIN value, error string, change handler, and unlock callback.
 * @returns {JSX.Element} Centered faculty PIN gate view.
 */
export function AdminPinGate(props) {
  const { pinInput, pinError, onPinChange, onUnlock } = props;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4">
        <Link
          to="/login"
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-teal hover:underline"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          Back to Student Portal
        </Link>

        <div className="card-surface space-y-5 border-t-[4px] border-t-navy p-6">
          <div className="flex items-center gap-3 border-b border-hairline pb-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-navy text-white">
              <ShieldCheck className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-serif text-xl font-semibold text-ink">
                Faculty / Anti-Ragging Admin Portal
              </h1>
              <p className="font-mono text-xs font-medium uppercase tracking-wider text-navy">
                GOVERNANCE CONSOLE · PROTOTYPE ONLY
              </p>
            </div>
          </div>

          <div className="card-stone p-3.5 text-sm leading-relaxed text-slate">
            <strong className="text-ink">Prototype PIN:</strong> Enter{' '}
            <code className="rounded border border-hairline bg-white px-1.5 py-0.5 font-mono font-medium text-ink">
              {ADMIN_DEMO_PIN}
            </code>{' '}
            to review case files, enforce 2-month suspensions with mandatory notes, and manage the
            NEC Roster.
          </div>

          <form onSubmit={onUnlock} className="space-y-4">
            <TextInput
              id="admin-pin"
              label="Faculty Admin Access PIN"
              type="password"
              inputMode="numeric"
              required
              className="font-mono tracking-widest"
              placeholder={`Enter ${ADMIN_DEMO_PIN}`}
              value={pinInput}
              onChange={(event) => onPinChange(event.target.value)}
              error={pinError}
            />
            <Button type="submit" size="lg" fullWidth>
              Unlock Governance Dashboard
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}

/**
 * Renders the modal header banner with close control.
 * @param {object} props - Title copy and close handler.
 * @returns {JSX.Element} Modal header block.
 */
function ModalHeaderBar(props) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-hairline pb-3">
      <div>
        <h2 id="faculty-modal-title" className="font-serif text-lg font-semibold text-ink">
          {props.titleText}
        </h2>
        <p className="text-xs text-slate">
          Every faculty decision is permanently recorded in the Audit Log.
        </p>
      </div>
      <button
        type="button"
        onClick={props.onCancel}
        aria-label="Close modal"
        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate hover:bg-paper"
      >
        <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
      </button>
    </div>
  );
}

/**
 * Renders the modal confirmation dialog requiring a written faculty note for Resolve or Suspend.
 * @param {object} props - Dialog target descriptor, note state/error, busy flag, callbacks.
 * @returns {JSX.Element | null} Accessible modal dialog or null when inactive.
 */
export function FacultyActionModal(props) {
  const { dialog, note, noteError, busy, onNoteChange, onConfirm, onCancel } = props;
  if (!dialog) {
    return null;
  }

  const isSuspend = dialog.type === 'suspend';
  const titleText = isSuspend
    ? `2-Month Suspension — ${dialog.name} (${dialog.regId})`
    : 'Resolve Safety Report';
  const ActionIcon = isSuspend ? Ban : CheckCircle2;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="faculty-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
    >
      <div className="w-full max-w-lg rounded-xl border border-rule-strong bg-white p-5 shadow-lg sm:p-6">
        <ModalHeaderBar titleText={titleText} onCancel={onCancel} />
        <div className="mt-4 space-y-4">
          <TextAreaInput
            id="faculty-modal-note"
            label="Written Faculty Review Note"
            required
            rows={REPORT_TEXTAREA_ROWS}
            placeholder="Explain decision and evidence reviewed..."
            value={note}
            onChange={(event) => onNoteChange(event.target.value)}
            error={noteError}
          />
          <div className="flex flex-wrap justify-end gap-2 border-t border-hairline pt-3">
            <Button variant="secondary" disabled={busy} onClick={onCancel}>
              Cancel
            </Button>
            <Button variant={isSuspend ? 'danger' : 'primary'} loading={busy} onClick={onConfirm}>
              <ActionIcon className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>{isSuspend ? 'Confirm 2-Month Suspend' : 'Confirm Resolve'}</span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
