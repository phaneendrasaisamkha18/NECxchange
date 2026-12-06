import React from 'react';
import { X } from 'lucide-react';
import { Button } from './Button';

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  loading = false,
  onConfirm,
  onCancel,
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-md space-y-4 rounded-lg border border-rule-strong bg-white p-6 shadow-card">
        <div className="flex items-start justify-between gap-3">
          <h2 id="confirm-dialog-title" className="font-serif text-xl font-semibold text-ink">
            {title}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close dialog"
            className="rounded p-1 text-slate hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
        <p className="text-sm text-slate">{description}</p>
        <div className="flex items-center justify-end gap-2 border-t border-hairline pt-4">
          <Button variant="secondary" size="sm" onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button variant={variant} size="sm" onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
