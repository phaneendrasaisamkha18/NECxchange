/**
 * @file Clean typographic brand lockup for NECxchange.
 * @description Uses Outfit bold wordmark with accessible emerald accent on the large 'x'.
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
      <div className="flex flex-col items-center py-2 text-center">
        <div
          data-testid="landing-brand-logo"
          className="font-display text-4xl font-bold leading-none tracking-[-0.01em] text-ink sm:text-5xl md:text-6xl"
        >
          NEC<span className="text-accent-fill">x</span>change
        </div>
        {subtitle && (
          <p className="mt-2 text-base font-medium leading-relaxed text-ink-soft sm:text-lg">
            {subtitle}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="leading-tight">
      <div className="font-display text-2xl font-bold text-ink">
        NEC<span className="text-accent-fill">x</span>change
      </div>
      {subtitle && <div className="text-sm text-ink-soft">{subtitle}</div>}
    </div>
  );
}
