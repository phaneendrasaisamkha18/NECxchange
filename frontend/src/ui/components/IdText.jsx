/**
 * @file Dedicated monospace typography component restricted strictly to NEC Registration IDs and masked IDs.
 * @description Centralizes approved `font-mono` usage for 12-character Reg IDs and `****6330` tokens cleanly.
 * @module @necxchange/frontend/ui/components/IdText
 */

/**
 * Renders a 12-character NEC Registration ID or masked ID (`****6330`) in clean tabular monospace.
 *
 * @param {{ children: import('react').ReactNode, className?: string }} props - Component props.
 * @returns {JSX.Element} Monospace inline identity token.
 */
export function IdText(props) {
  const { children, className = '' } = props;
  return <span className={`font-mono tabular-nums tracking-wide ${className}`}>{children}</span>;
}
