/**
 * @file Icon-free tabular metric card for Faculty Admin and campus KPI summaries.
 * @description Renders clean border-topped numeric metrics in Inter with strict WCAG AA semantic colours.
 * @module @necxchange/frontend/ui/components/StatCard
 */

const TONE_CLASSES = new Map([
  ['neutral', { border: 'border-t-ink', label: 'text-ink-soft', value: 'text-ink' }],
  [
    'emerald',
    { border: 'border-t-accent-text', label: 'text-accent-text', value: 'text-accent-text' },
  ],
  ['crimson', { border: 'border-t-crimson', label: 'text-crimson', value: 'text-crimson' }],
  ['amber', { border: 'border-t-amber', label: 'text-amber', value: 'text-amber' }],
]);

/**
 * Renders a compact numeric KPI summary card without decorative icons.
 *
 * @param {{ label: string, value: string|number, caption?: string, tone?: 'neutral'|'emerald'|'crimson'|'amber' }} props - Stat card props.
 * @returns {JSX.Element} Tabular KPI card element.
 */
export function StatCard(props) {
  const { label, value, caption, tone = 'neutral' } = props;
  const styles = TONE_CLASSES.get(tone) || TONE_CLASSES.get('neutral');

  return (
    <div className={`card-surface space-y-1.5 border-t-[3px] p-4 ${styles.border}`}>
      <div className={`text-sm font-semibold ${styles.label}`}>{label}</div>
      <div className={`font-sans text-2xl font-bold tabular-nums ${styles.value}`}>{value}</div>
      {caption && <div className="text-sm tabular-nums text-muted">{caption}</div>}
    </div>
  );
}
