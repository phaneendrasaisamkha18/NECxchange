import React from 'react';
import { AlertCircle, CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';

const STYLES = {
  success: 'bg-emerald-tint border-emerald text-emerald',
  error: 'bg-crimson-tint border-crimson text-crimson',
  warning: 'bg-amber-tint border-amber text-amber',
  info: 'bg-paper border-rule-strong text-navy',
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
        <Icon className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span>{message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="shrink-0 rounded p-0.5 hover:opacity-75 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
        >
          <X className="h-4 w-4" strokeWidth={1.75} />
        </button>
      )}
    </div>
  );
}
