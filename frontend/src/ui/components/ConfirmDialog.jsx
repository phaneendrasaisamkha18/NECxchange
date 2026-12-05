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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F223A]/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="card-surface w-full max-w-md p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <h2 id="confirm-dialog-title" className="font-serif text-lg font-semibold text-[#18181B]">
            {title}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close dialog"
            className="text-[#475569] hover:text-[#18181B] p-1 rounded"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
        <p className="text-sm text-[#475569] leading-relaxed">{description}</p>
        <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#DCD9D0]">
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
