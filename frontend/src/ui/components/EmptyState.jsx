/**
 * @file Standardized empty-state, loading-state, and retryable error-state callouts.
 * @description Provides calm editorial messaging and live status regions when async views load or fail.
 * @module @necxchange/frontend/ui/components/EmptyState
 */

import { Link } from 'react-router-dom';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { Button } from './Button.jsx';

/**
 * Renders a polite loading placeholder while data resolves.
 * @param {object} props - Loading message configuration.
 * @returns {JSX.Element} Accessible status card.
 */
export function LoadingState(props) {
  const { message = 'Loading campus records...' } = props;
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center gap-3 rounded-xl border border-hairline bg-paper px-6 py-12 text-center"
    >
      <Loader2 className="h-6 w-6 animate-spin text-navy" strokeWidth={1.75} aria-hidden="true" />
      <p className="text-sm font-medium text-slate">{message}</p>
    </div>
  );
}

/**
 * Renders a recoverable error callout with an optional retry action button.
 * @param {object} props - Error text and retry handler.
 * @returns {JSX.Element} Alert container element.
 */
export function ErrorState(props) {
  const { message = 'Unable to load records right now.', onRetry } = props;
  return (
    <div
      role="alert"
      className="rounded-xl border border-crimson/35 bg-crimson-tint px-6 py-8 text-center"
    >
      <AlertTriangle
        className="mx-auto mb-2.5 h-6 w-6 text-crimson"
        strokeWidth={1.75}
        aria-hidden="true"
      />
      <h2 className="font-display text-lg font-semibold text-ink">Unable to load view</h2>
      <p className="mx-auto mt-1 max-w-md text-sm text-crimson">{message}</p>
      {onRetry && (
        <div className="mt-4">
          <Button variant="secondary" onClick={onRetry}>
            Retry
          </Button>
        </div>
      )}
    </div>
  );
}

/**
 * Renders an empty-state callout with optional navigation or callback button.
 * @param {object} props - EmptyState display options.
 * @returns {JSX.Element} Styled empty-state container.
 */
export function EmptyState(props) {
  const { icon: Icon, title, description, actionLabel, actionTo, onAction, children } = props;

  return (
    <div className="rounded-xl border border-hairline bg-paper px-6 py-10 text-center">
      {Icon && (
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-hairline bg-white text-slate">
          <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
        </div>
      )}
      <h2 className="font-display text-lg font-semibold text-ink">{title}</h2>
      {description && <p className="mx-auto mt-1.5 max-w-md text-sm text-slate">{description}</p>}
      {actionLabel && actionTo && (
        <div className="mt-5">
          <Link
            to={actionTo}
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-navy bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navy-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
          >
            {actionLabel}
          </Link>
        </div>
      )}
      {actionLabel && onAction && !actionTo && (
        <div className="mt-5">
          <Button onClick={onAction}>{actionLabel}</Button>
        </div>
      )}
      {children}
    </div>
  );
}
