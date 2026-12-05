import React from 'react';
import { AlertCircle, Clock, Inbox } from 'lucide-react';
import { Button } from './Button';

export function LoadingState({ message = 'Loading campus data...' }) {
  return (
    <div className="card-surface p-8 text-center flex flex-col items-center justify-center gap-2">
      <Clock className="w-6 h-6 text-[#0F4C5C]" aria-hidden="true" />
      <p className="text-sm font-medium text-[#475569]">{message}</p>
    </div>
  );
}

export function ErrorState({ message = 'Something went wrong.', onRetry }) {
  return (
    <div
      role="alert"
      className="card-surface p-6 border-[#FECACA] bg-[#FEF2F2] text-center flex flex-col items-center gap-3"
    >
      <AlertCircle className="w-6 h-6 text-[#B91C1C]" aria-hidden="true" />
      <p className="text-sm font-medium text-[#B91C1C]">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Try Again
        </Button>
      )}
    </div>
  );
}

export function EmptyState({ title, description, actionLabel, onAction, icon: Icon = Inbox }) {
  return (
    <div className="card-surface p-8 text-center flex flex-col items-center justify-center gap-2">
      <div className="w-10 h-10 rounded-full bg-[#F1F5F9] flex items-center justify-center text-[#64748B]">
        <Icon className="w-5 h-5" aria-hidden="true" />
      </div>
      <h3 className="text-sm font-semibold text-[#0F172A] mt-1">{title}</h3>
      {description && <p className="text-xs text-[#64748B] max-w-sm">{description}</p>}
      {actionLabel && onAction && (
        <div className="mt-2">
          <Button variant="secondary" size="sm" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      )}
    </div>
  );
}
