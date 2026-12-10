/**
 * Single source of truth for NECxchange colours, typography, and spacing tokens.
 */
export const NEC_COLOR_TOKENS = {
  canvas: '#F8FAFC',
  card: '#FFFFFF',
  border: '#E2E8F0',
  ink: '#0F172A',
  'ink-soft': '#475569',
  muted: '#64748B',
  'accent-text': '#047857',
  'accent-fill': '#059669',
  vellum: '#F8FAFC',
  paper: '#F8FAFC',
  white: '#FFFFFF',
  'ink-2': '#1E293B',
  slate: '#475569',
  'slate-muted': '#64748B',
  hairline: '#E2E8F0',
  'rule-strong': '#CBD5E1',
  navy: {
    DEFAULT: '#0F172A',
    hover: '#1E293B',
  },
  teal: '#047857',
  brass: '#8A6A2F',
  emerald: {
    DEFAULT: '#047857',
    tint: '#ECFDF5',
  },
  amber: {
    DEFAULT: '#92400E',
    tint: '#FEFCE8',
  },
  crimson: {
    DEFAULT: '#B91C1C',
    tint: '#FEF2F2',
  },
};

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        sans: ['"Inter"', 'system-ui', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      fontSize: {
        xs: ['12px', { lineHeight: '16px' }],
        label: ['12px', { lineHeight: '16px', letterSpacing: '0.04em', fontWeight: '500' }],
        sm: ['14px', { lineHeight: '20px' }],
        base: ['16px', { lineHeight: '24px' }],
        lg: ['18px', { lineHeight: '26px', letterSpacing: '-0.015em' }],
        xl: ['22px', { lineHeight: '28px', letterSpacing: '-0.02em' }],
        '2xl': ['26px', { lineHeight: '32px', letterSpacing: '-0.02em' }],
        '3xl': ['32px', { lineHeight: '38px', letterSpacing: '-0.02em' }],
        hero: ['32px', { lineHeight: '38px', letterSpacing: '-0.02em', fontWeight: '700' }],
        '4xl': ['42px', { lineHeight: '48px', letterSpacing: '-0.025em', fontWeight: '700' }],
      },
      colors: {
        ...NEC_COLOR_TOKENS,
      },
      borderRadius: {
        DEFAULT: '6px',
        md: '6px',
        lg: '8px',
        xl: '10px',
      },
      boxShadow: {
        card: '0 1px 3px rgba(15, 23, 42, 0.05)',
        'card-hover': '0 4px 10px rgba(15, 23, 42, 0.07)',
      },
      transitionDuration: {
        150: '150ms',
        200: '200ms',
      },
    },
  },
  plugins: [],
};
