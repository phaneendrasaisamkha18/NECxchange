import React from 'react';
import { AlertCircle, Clock, Inbox } from 'lucide-react';
import { Button } from './Button';

export function LoadingState({ message = 'Loading campus records...' }) {
  return (
    <div className="card-surface flex flex-col items-center justify-center gap-2 p-8 text-center">
      <Clock className="h-6 w-6 text-[#163052]" strokeWidth={1.75} aria-hidden="true" />
      <p className="text-sm font-medium text-[#475569]">{message}</p>
    </div>
  );
}

export function ErrorState({ message = 'Something went wrong.', onRetry }) {
  return (
    <div
      role="alert"
      className="card-surface flex flex-col items-center gap-3 border-[#FECACA] bg-[#FEF2F2] p-6 text-center"
    >
      <AlertCircle className="h-6 w-6 text-[#B91C1C]" strokeWidth={1.75} aria-hidden="true" />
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
    <div className="card-surface flex flex-col items-center justify-center gap-2 p-8 text-center">
      <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E4E1D8] bg-[#F2F0EA] text-[#475569]">
        <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
      </div>
      <h3 className="mt-1 font-serif text-base font-semibold text-[#18181B]">{title}</h3>
      {description && (
        <p className="max-w-sm text-xs leading-relaxed text-[#475569]">{description}</p>
      )}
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
