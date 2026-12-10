/**
 * @file Reusable compact page header with Outfit title, metadata line, and action slot.
 * @description Standardizes top page hierarchy cleanly across Hub, Browse, History, Advisor, and Admin screens.
 * @module @necxchange/frontend/ui/components/PageHeader
 */

/**
 * Renders a clean white bordered page header card with `h1` heading and optional right actions.
 *
 * @param {{ title: string, subtitle?: string, meta?: import('react').ReactNode, actions?: import('react').ReactNode, className?: string }} props - Header props.
 * @returns {JSX.Element} Accessible bordered page header container.
 */
export function PageHeader(props) {
  const { title, subtitle, meta, actions, className = '' } = props;
  return (
    <section
      className={`card-surface flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center ${className}`}
    >
      <div className="space-y-1.5">
        {meta && <div className="text-sm text-ink-soft">{meta}</div>}
        <h1 className="font-display text-2xl font-bold leading-tight text-ink sm:text-3xl">
          {title}
        </h1>
        {subtitle && <p className="text-sm leading-relaxed text-ink-soft">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </section>
  );
}
