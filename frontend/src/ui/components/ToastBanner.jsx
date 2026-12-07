/**
 * @file Ephemeral toast notification banner for feedback and alerts.
 * @description Supports both direct { type, message } props and { toast } objects with a >=44px close target.
 * @module @necxchange/frontend/ui/components/ToastBanner
 */

import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

const TOAST_STYLE_MAP = new Map([
  ['success', { wrap: 'border-emerald/40 bg-emerald-tint text-emerald', Icon: CheckCircle2 }],
  ['error', { wrap: 'border-crimson/40 bg-crimson-tint text-crimson', Icon: AlertCircle }],
  ['warning', { wrap: 'border-amber/40 bg-amber-tint text-amber', Icon: AlertTriangle }],
  ['info', { wrap: 'border-teal/40 bg-paper text-teal', Icon: Info }],
]);

/**
 * Extracts normalized message and style config cleanly from ToastBanner props.
 * @param {object} props - ToastBanner props.
 * @returns {object | null} Normalized toast entry or null when empty.
 */
function resolveToastData(props) {
  const toastObj = props.toast || {};
  const resolvedMessage = props.message || toastObj.message || '';
  if (!resolvedMessage) {
    return null;
  }
  const resolvedType = props.type || toastObj.type || 'info';
  const style = TOAST_STYLE_MAP.get(resolvedType) || TOAST_STYLE_MAP.get('info');
  return { resolvedMessage, resolvedType, style };
}

/**
 * Renders a dismissible feedback toast banner.
 * @param {object} props - Toast object or type/message props and dismissal callback.
 * @returns {JSX.Element | null} Toast container or null when absent.
 */
export function ToastBanner(props) {
  const { onDismiss } = props;
  const data = resolveToastData(props);
  if (!data) {
    return null;
  }

  const { wrap, Icon } = data.style;
  const ariaRole = data.resolvedType === 'error' ? 'alert' : 'status';

  return (
    <div
      role={ariaRole}
      aria-live={ariaRole === 'alert' ? 'assertive' : 'polite'}
      className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-sm ${wrap}`}
    >
      <div className="flex items-center gap-2.5">
        <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span>{data.resolvedMessage}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg hover:bg-white/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
        >
          <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
