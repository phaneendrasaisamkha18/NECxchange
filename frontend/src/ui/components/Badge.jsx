/**
 * @file Semantic badge component (status, mode, urgency, and custom tone pill badges).
 * @description Renders high-contrast WCAG AA pill badges using Map lookups and tabular monospace digits.
 * @module @necxchange/frontend/ui/components/Badge
 */

const TONE_CLASS_MAP = new Map([
  ['neutral', 'border-hairline bg-paper text-ink-2'],
  ['emerald', 'border-emerald/35 bg-emerald-tint text-emerald'],
  ['amber', 'border-amber/35 bg-amber-tint text-amber'],
  ['crimson', 'border-crimson/35 bg-crimson-tint text-crimson'],
  ['navy', 'border-navy/25 bg-paper text-navy'],
  ['teal', 'border-teal/35 bg-teal/10 text-teal'],
]);

const STATUS_STYLE_MAP = new Map([
  ['OPEN', { tone: 'emerald', label: 'Open' }],
  ['DONATE', { tone: 'emerald', label: '₹0 Donation' }],
  ['FREE', { tone: 'emerald', label: '₹0 Donation' }],
  ['DONATED', { tone: 'emerald', label: 'Donated' }],
  ['RESOLVED', { tone: 'emerald', label: 'Resolved' }],
  ['COMPLETED', { tone: 'emerald', label: 'Completed' }],
  ['SELL', { tone: 'navy', label: 'Resale' }],
  ['SOLD', { tone: 'navy', label: 'Sold' }],
  ['FIXED/LOCKED', { tone: 'amber', label: 'Fixed/Locked' }],
  ['LOCKED', { tone: 'amber', label: 'Locked #1' }],
  ['OTP', { tone: 'amber', label: 'OTP Active' }],
  ['MEDIUM', { tone: 'amber', label: 'Medium' }],
  ['PENDING', { tone: 'amber', label: 'In Queue' }],
  ['HIGH', { tone: 'crimson', label: 'High Urgency' }],
  ['SUSPENDED', { tone: 'crimson', label: 'Suspended' }],
  ['REMOVED', { tone: 'crimson', label: 'Removed' }],
  ['LOW', { tone: 'neutral', label: 'Low' }],
]);

/**
 * Resolves badge text content cleanly without high cyclomatic branching.
 * @param {object} props - Raw badge props.
 * @param {object | undefined} mapped - Matched status style record.
 * @returns {*} Renderable badge label node.
 */
function resolveBadgeContent(props, mapped) {
  if (props.children) {
    return props.children;
  }
  if (props.label) {
    return props.label;
  }
  return mapped ? mapped.label : props.status;
}

/**
 * Resolves badge tone class, font family, and text content outside render to keep complexity low.
 * @param {object} props - Raw badge props.
 * @returns {object} Resolved visual classNames and text content.
 */
function resolveBadgeDisplay(props) {
  const normalized = String(props.status || '')
    .trim()
    .toUpperCase();
  const mapped = STATUS_STYLE_MAP.get(normalized);
  const resolvedTone = props.tone || (mapped ? mapped.tone : 'neutral');
  const toneClass = TONE_CLASS_MAP.get(resolvedTone) || TONE_CLASS_MAP.get('neutral');
  const fontClass = props.mono || Boolean(props.status) ? 'font-mono tabular-nums' : 'font-sans';
  return { toneClass, fontClass, content: resolveBadgeContent(props, mapped) };
}

/**
 * Renders a compact high-contrast status, tone, or custom label badge.
 * @param {object} props - Badge properties ({ status, tone, label, mono, children, className }).
 * @returns {JSX.Element} Styled inline span badge.
 */
export function Badge(props) {
  const { className = '' } = props;
  const { toneClass, fontClass, content } = resolveBadgeDisplay(props);

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold uppercase tracking-wide ${toneClass} ${fontClass} ${className}`}
    >
      {content}
    </span>
  );
}
