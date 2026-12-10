/**
 * @file Dedicated monospace component restricted strictly to 4-digit campus handover OTP codes.
 * @description Centralizes approved `font-mono` display formatting for live verification OTPs.
 * @module @necxchange/frontend/ui/components/OtpCode
 */

/**
 * Renders a 4-digit handover OTP code in crisp spaced tabular monospace.
 *
 * @param {object} props - OTP code via `code` or `children`, optional `testId` or `data-testid`, and `className`.
 * @returns {JSX.Element} Monospace OTP element.
 */
export function OtpCode(props) {
  const { code, children, testId, className = '', ...rest } = props;
  const displayValue = children ?? code;
  const resolvedTestId = rest['data-testid'] || testId;
  return (
    <span
      data-testid={resolvedTestId}
      className={`font-mono text-2xl font-bold tabular-nums tracking-[0.25em] text-ink ${className}`}
    >
      {displayValue}
    </span>
  );
}
