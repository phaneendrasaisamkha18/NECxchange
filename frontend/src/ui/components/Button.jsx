import React from 'react';

const VARIANT_CLASSES = {
  primary:
    'bg-navy text-white border border-navy hover:bg-navy-hover hover:border-navy-hover focus-visible:ring-teal',
  secondary:
    'bg-white text-ink border border-slate-muted hover:bg-paper hover:border-navy focus-visible:ring-teal',
  amber: 'bg-amber text-white border border-amber hover:opacity-90 focus-visible:ring-teal',
  emerald: 'bg-emerald text-white border border-emerald hover:opacity-90 focus-visible:ring-teal',
  danger: 'bg-crimson text-white border border-crimson hover:opacity-90 focus-visible:ring-teal',
  'danger-outline':
    'bg-white text-crimson border border-crimson hover:bg-crimson-tint focus-visible:ring-teal',
  'danger-plain':
    'bg-transparent text-crimson border border-transparent hover:bg-crimson-tint focus-visible:ring-teal',
  ghost:
    'bg-transparent text-slate border border-transparent hover:bg-paper hover:text-ink focus-visible:ring-teal',
};

const SIZE_CLASSES = {
  sm: 'px-3 py-1.5 text-xs',
  md: 'px-4 py-2 text-sm',
  lg: 'px-5 py-2.5 text-sm',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  loading = false,
  disabled = false,
  fullWidth = false,
  className = '',
  ...props
}) {
  const isDisabled = disabled || loading;
  return (
    <button
      type={type}
      disabled={isDisabled}
      className={[
        'inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors duration-150',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-vellum',
        'disabled:cursor-not-allowed disabled:opacity-50',
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary,
        SIZE_CLASSES[size] || SIZE_CLASSES.md,
        fullWidth ? 'w-full' : '',
        className,
      ].join(' ')}
      {...props}
    >
      {loading ? 'Please wait...' : children}
    </button>
  );
}
