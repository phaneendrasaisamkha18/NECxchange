import React from 'react';

const VARIANT_CLASSES = {
  primary:
    'bg-[#163052] text-white border border-[#163052] hover:bg-[#10243E] hover:border-[#10243E] focus-visible:ring-[#163052]',
  secondary:
    'bg-white text-[#18181B] border border-[#DCD9D0] hover:bg-[#F2F0EA] hover:border-[#C2BEB2] focus-visible:ring-[#163052]',
  amber:
    'bg-[#B45309] text-white border border-[#B45309] hover:bg-[#92400E] hover:border-[#92400E] focus-visible:ring-[#B45309]',
  emerald:
    'bg-[#15803D] text-white border border-[#15803D] hover:bg-[#166534] hover:border-[#166534] focus-visible:ring-[#15803D]',
  danger:
    'bg-[#B91C1C] text-white border border-[#B91C1C] hover:bg-[#991B1B] focus-visible:ring-[#B91C1C]',
  'danger-outline':
    'bg-white text-[#B91C1C] border border-[#FECACA] hover:bg-[#FEF2F2] focus-visible:ring-[#B91C1C]',
  'danger-plain':
    'bg-transparent text-[#B91C1C] border border-transparent hover:bg-[#FEF2F2] focus-visible:ring-[#B91C1C]',
  ghost:
    'bg-transparent text-[#475569] border border-transparent hover:bg-[#F2F0EA] hover:text-[#18181B] focus-visible:ring-[#163052]',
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
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
        'disabled:opacity-50 disabled:cursor-not-allowed',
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
