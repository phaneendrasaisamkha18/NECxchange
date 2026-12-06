import React from 'react';
import { AlertCircle, Clock, Inbox } from 'lucide-react';
import { Button } from './Button';

export function LoadingState({ message = 'Loading campus records...' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 border-y border-hairline py-10 text-center">
      <Clock className="h-5 w-5 text-navy" strokeWidth={1.75} aria-hidden="true" />
      <p className="text-sm font-medium text-slate">{message}</p>
    </div>
  );
}

export function ErrorState({ message = 'Something went wrong.', onRetry }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-lg border border-crimson bg-crimson-tint p-6 text-center"
    >
      <AlertCircle className="h-6 w-6 text-crimson" strokeWidth={1.75} aria-hidden="true" />
      <p className="text-sm font-medium text-crimson">{message}</p>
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
    <div className="flex flex-col items-center justify-center gap-2 border-y border-hairline py-10 text-center">
      <Icon className="h-5 w-5 text-slate" strokeWidth={1.75} aria-hidden="true" />
      <h3 className="mt-1 font-serif text-lg font-semibold text-ink">{title}</h3>
      {description && <p className="max-w-sm text-sm text-slate-muted">{description}</p>}
      {actionLabel && onAction && (
        <div className="mt-3">
          <Button variant="secondary" size="sm" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      )}
    </div>
  );
}
