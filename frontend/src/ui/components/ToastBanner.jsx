import React from 'react';
import { AlertCircle, CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';

const STYLES = {
  success: 'bg-[#DCFCE7] border-[#BBF7D0] text-[#15803D]',
  error: 'bg-[#FEE2E2] border-[#FECACA] text-[#B91C1C]',
  warning: 'bg-[#FEF3C7] border-[#FDE68A] text-[#B45309]',
  info: 'bg-[#EEF6F8] border-[#CBD5E1] text-[#0F4C5C]',
};

const ICONS = {
  success: CheckCircle2,
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info,
};

export function ToastBanner({ type = 'info', message, onDismiss, className = '' }) {
  if (!message) return null;
  const Icon = ICONS[type] || Info;
  return (
    <div
      role={type === 'error' ? 'alert' : 'status'}
      className={`flex items-start justify-between gap-3 rounded-md border px-3.5 py-2.5 text-sm ${
        STYLES[type] || STYLES.info
      } ${className}`}
    >
      <div className="flex items-start gap-2.5">
        <Icon className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
        <span>{message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="p-0.5 rounded hover:opacity-75 shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
