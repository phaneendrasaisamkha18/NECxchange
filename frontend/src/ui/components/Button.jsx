/**
 * @file Accessible primary, secondary, danger, outline, success, and ghost button component.
 * @description Enforces >=44px mobile touch targets, clear focus-visible rings, and loading state announcements.
 * @module @necxchange/frontend/ui/components/Button
 */

const VARIANT_CLASS_MAP = new Map([
  ['primary', 'border-navy bg-navy text-white hover:bg-navy-hover'],
  ['secondary', 'border-rule-strong bg-white text-ink hover:border-navy hover:bg-paper'],
  ['outline', 'border-rule-strong bg-white text-ink hover:border-navy hover:bg-paper'],
  ['danger', 'border-crimson bg-crimson text-white hover:bg-crimson/90'],
  ['danger-outline', 'border-crimson/40 bg-white text-crimson hover:bg-crimson-tint'],
  ['danger-plain', 'border-transparent bg-transparent text-crimson hover:bg-crimson-tint'],
  ['success', 'border-emerald bg-emerald text-white hover:bg-emerald/90'],
  ['ghost', 'border-transparent bg-transparent text-slate hover:bg-paper hover:text-ink'],
]);

const SIZE_CLASS_MAP = new Map([
  ['sm', 'min-h-[44px] px-3 py-1.5 text-xs sm:min-h-[38px]'],
  ['md', 'min-h-[44px] px-4 py-2 text-sm'],
  ['lg', 'min-h-[48px] px-5 py-2.5 text-base'],
]);

/**
 * Computes computed styling and disabled state attributes for Button.
 * @param {object} props - Raw Button component props.
 * @returns {object} Resolved classes and DOM state flags.
 */
function resolveButtonStyle(props) {
  const variantClass = VARIANT_CLASS_MAP.get(props.variant) || VARIANT_CLASS_MAP.get('primary');
  const sizeClass = SIZE_CLASS_MAP.get(props.size) || SIZE_CLASS_MAP.get('md');
  const widthClass = props.fullWidth ? 'w-full' : '';
  return {
    variantClass,
    sizeClass,
    widthClass,
    isDisabled: Boolean(props.disabled || props.loading),
  };
}

/**
 * Renders an accessible campus portal button with consistent focus indicators and tap targets.
 * @param {object} props - Button attributes and styling options.
 * @returns {JSX.Element} Native HTML button element.
 */
export function Button(props) {
  const {
    variant: _variant,
    size: _size,
    type = 'button',
    disabled: _disabled,
    loading = false,
    fullWidth: _fullWidth,
    className = '',
    children,
    ...rest
  } = props;

  const { variantClass, sizeClass, widthClass, isDisabled } = resolveButtonStyle(props);

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading ? 'true' : undefined}
      className={`inline-flex items-center justify-center gap-2 rounded-lg border font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal focus-visible:ring-offset-2 focus-visible:ring-offset-vellum disabled:cursor-not-allowed disabled:opacity-55 ${variantClass} ${sizeClass} ${widthClass} ${className}`}
      {...rest}
    >
      {loading ? 'Please wait...' : children}
    </button>
  );
}
