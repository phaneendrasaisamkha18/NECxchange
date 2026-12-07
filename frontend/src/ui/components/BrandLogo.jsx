/**
 * @file Brand SVG emblem and typography lockup for NECxchange.
 * @description Renders crisp inline architectural/exchange vector marks scaled via module constants.
 * @module @necxchange/frontend/ui/components/BrandLogo
 */

import {
  BRAND_EMBLEM_DEFAULT_SIZE,
  BRAND_EMBLEM_NAV_SIZE,
  LOGO_HEIGHT_DEFAULT,
  LOGO_HEIGHT_HERO,
  LOGO_WIDTH_RATIO,
} from '../../lib/constants.js';

/**
 * Renders the NECxchange crossed-arrows architectural X vector mark.
 * @param {object} props - Height and optional className.
 * @returns {JSX.Element} Accessible SVG vector mark.
 */
function ExchangeXMark(props) {
  const { height = LOGO_HEIGHT_DEFAULT, className = '' } = props;
  const width = Math.round(height * LOGO_WIDTH_RATIO);

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 60 50"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <path
        d="M10 10L48 40"
        className="text-navy"
        stroke="currentColor"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d="M40 10L49 10L49 19"
        className="text-navy"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M49 10L11 40"
        className="text-teal"
        stroke="currentColor"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d="M20 40L11 40L11 31"
        className="text-teal"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="30" cy="25" r="4" className="text-brass" fill="currentColor" />
    </svg>
  );
}

/**
 * Renders the compact square NECxchange emblem inside a bordered white frame.
 * @param {object} props - Emblem size and optional className.
 * @returns {JSX.Element} Bordered emblem container.
 */
function BrandEmblem(props) {
  const { size = BRAND_EMBLEM_DEFAULT_SIZE, className = '' } = props;
  return (
    <span
      className={`inline-flex items-center justify-center rounded-lg border border-hairline bg-white p-1 ${className}`}
    >
      <ExchangeXMark height={size} />
    </span>
  );
}

/**
 * Renders the full NECxchange horizontal or stacked brand wordmark and emblem.
 * @param {object} props - Variant ('hero' or 'nav') and optional slogan/subtitle strings.
 * @returns {JSX.Element} Brand header lockup.
 */
export function BrandLogo(props) {
  const { variant = 'nav', slogan, subtitle } = props;

  if (variant === 'hero') {
    return (
      <div className="flex flex-col items-center gap-3 text-center">
        <ExchangeXMark height={LOGO_HEIGHT_HERO} />
        <div className="space-y-1">
          <div className="font-serif text-3xl font-bold tracking-tight text-navy sm:text-4xl">
            NEC<span className="text-teal">x</span>change
          </div>
          {slogan && <p className="font-serif text-base italic text-slate">{slogan}</p>}
          {subtitle && (
            <p className="text-xs font-semibold uppercase tracking-widest text-brass">{subtitle}</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2.5">
      <BrandEmblem size={BRAND_EMBLEM_NAV_SIZE} />
      <div className="leading-tight">
        <div className="font-serif text-lg font-bold tracking-tight text-navy">
          NEC<span className="text-teal">x</span>change
        </div>
        <p className="hidden text-xs font-medium text-slate sm:block">NEC Campus Gear Exchange</p>
      </div>
    </div>
  );
}
