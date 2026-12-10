/**
 * @file Clean typographic brand lockup for NECxchange.
 * @description Uses Plus Jakarta Sans bold wordmark with accessible emerald accent on the large 'x'.
 * @module @necxchange/frontend/ui/components/BrandLogo
 */

/**
 * Renders the clean NECxchange brand wordmark without decorative clutter.
 *
 * @param {object} props - Variant ('hero' or 'nav') and optional campus subtitle.
 * @returns {JSX.Element} Brand wordmark lockup.
 */
export function BrandLogo(props) {
  const { variant = 'nav', subtitle } = props;

  if (variant === 'hero') {
    return (
      <div className="flex flex-col items-center gap-1.5 text-center">
        <div className="font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          NEC<span className="text-accent-fill">x</span>change
        </div>
        {subtitle && <p className="text-sm font-medium text-ink-soft">{subtitle}</p>}
      </div>
    );
  }

  return (
    <div className="leading-tight">
      <div className="font-display text-2xl font-bold tracking-tight text-ink">
        NEC<span className="text-accent-fill">x</span>change
      </div>
      {subtitle && <div className="text-xs text-ink-soft">{subtitle}</div>}
    </div>
  );
}
