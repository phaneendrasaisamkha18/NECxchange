import React from 'react';
import { AlertCircle, CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';

const STYLES = {
  success: 'bg-[#ECFDF5] border-[#BBF7D0] text-[#15803D]',
  error: 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]',
  warning: 'bg-[#FEFCE8] border-[#FDE68A] text-[#92400E]',
  info: 'bg-[#EDF2F7] border-[#C7D3E3] text-[#163052]',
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
      className={`flex items-start justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-sm ${
        STYLES[type] || STYLES.info
      } ${className}`}
    >
      <div className="flex items-start gap-2.5">
        <Icon className="w-4 h-4 mt-0.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span>{message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="p-0.5 rounded hover:opacity-75 shrink-0"
        >
          <X className="w-4 h-4" strokeWidth={1.75} />
        </button>
      )}
    </div>
  );
}
