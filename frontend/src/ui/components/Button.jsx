import React from 'react';

const VARIANT_CLASSES = {
  primary:
    'bg-[#0F766E] text-white border border-[#0F766E] hover:bg-[#0D5F58] hover:border-[#0D5F58] focus-visible:ring-[#0F766E]',
  secondary:
    'bg-white text-[#0F172A] border border-[#CBD5E1] hover:bg-[#F8FAFC] hover:border-[#94A3B8] focus-visible:ring-[#0F766E]',
  amber:
    'bg-[#F59E0B] text-[#0F172A] border border-[#F59E0B] hover:bg-[#D97706] hover:text-white hover:border-[#D97706] focus-visible:ring-[#D97706]',
  emerald:
    'bg-[#059669] text-white border border-[#059669] hover:bg-[#047857] hover:border-[#047857] focus-visible:ring-[#059669]',
  danger:
    'bg-[#DC2626] text-white border border-[#DC2626] hover:bg-[#B91C1C] focus-visible:ring-[#DC2626]',
  'danger-outline':
    'bg-white text-[#DC2626] border border-[#FECACA] hover:bg-[#FEF2F2] focus-visible:ring-[#DC2626]',
  'danger-plain':
    'bg-transparent text-[#DC2626] border border-transparent hover:bg-[#FEF2F2] focus-visible:ring-[#DC2626]',
  ghost:
    'bg-transparent text-[#475569] border border-transparent hover:bg-[#E2E8F0]/60 hover:text-[#0F172A] focus-visible:ring-[#0F766E]',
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
