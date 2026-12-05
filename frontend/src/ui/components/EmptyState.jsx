import React from 'react';
import { AlertCircle, Clock, Inbox } from 'lucide-react';
import { Button } from './Button';

export function LoadingState({ message = 'Loading campus records...' }) {
  return (
    <div className="card-surface p-8 text-center flex flex-col items-center justify-center gap-2">
      <Clock className="w-6 h-6 text-[#163052]" strokeWidth={1.75} aria-hidden="true" />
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
      <AlertCircle className="w-6 h-6 text-[#B91C1C]" strokeWidth={1.75} aria-hidden="true" />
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
      <div className="w-10 h-10 rounded-full bg-[#F2F0EA] border border-[#E4E1D8] flex items-center justify-center text-[#475569]">
        <Icon className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
      </div>
      <h3 className="font-serif text-base font-semibold text-[#18181B] mt-1">{title}</h3>
      {description && <p className="text-xs text-[#475569] max-w-sm leading-relaxed">{description}</p>}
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
