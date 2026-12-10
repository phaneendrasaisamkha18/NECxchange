/**
 * Single source of truth for NECxchange colours, typography, and spacing tokens.
 */
export const NEC_COLOR_TOKENS = {
  canvas: '#F7F9FB',
  card: '#FFFFFF',
  border: '#E5E9F0',
  ink: '#111827',
  'ink-soft': '#374151',
  muted: '#5B6474',
  'accent-text': '#047857',
  'accent-fill': '#059669',
  vellum: '#F7F9FB',
  paper: '#F7F9FB',
  white: '#FFFFFF',
  'ink-2': '#1F2937',
  slate: '#374151',
  'slate-muted': '#5B6474',
  hairline: '#E5E9F0',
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
        display: ['"Outfit"', 'system-ui', 'sans-serif'],
        sans: ['"DM Sans"', 'system-ui', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      fontSize: {
        xs: ['12px', { lineHeight: '18px' }],
        label: ['12px', { lineHeight: '18px', letterSpacing: '0.03em', fontWeight: '500' }],
        sm: ['14px', { lineHeight: '22px' }],
        base: ['16px', { lineHeight: '26px' }],
        lg: ['18px', { lineHeight: '28px', letterSpacing: '0em' }],
        xl: ['20px', { lineHeight: '28px', letterSpacing: '0em' }],
        '2xl': ['26px', { lineHeight: '34px', letterSpacing: '-0.005em' }],
        '3xl': ['32px', { lineHeight: '40px', letterSpacing: '-0.01em' }],
        hero: ['32px', { lineHeight: '40px', letterSpacing: '-0.01em', fontWeight: '700' }],
        '4xl': ['42px', { lineHeight: '50px', letterSpacing: '-0.01em', fontWeight: '700' }],
      },
      colors: {
        ...NEC_COLOR_TOKENS,
      },
      borderRadius: {
        DEFAULT: '8px',
        md: '8px',
        lg: '10px',
        xl: '12px',
        '2xl': '16px',
      },
      boxShadow: {
        card: '0 2px 10px rgba(15, 23, 42, 0.04)',
        'card-hover': '0 6px 18px rgba(15, 23, 42, 0.06)',
      },
      transitionDuration: {
        150: '150ms',
        200: '200ms',
      },
    },
  },
  plugins: [],
};
