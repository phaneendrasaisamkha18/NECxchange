/**
 * Single source of truth for NECxchange colours, typography, and spacing tokens.
 */
export const NEC_COLOR_TOKENS = {
  vellum: '#F5F3EE',
  paper: '#FBFAF7',
  white: '#FFFFFF',
  ink: '#0F172A',
  'ink-2': '#1E293B',
  slate: '#475569',
  'slate-muted': '#5F6B7A',
  hairline: '#DDD8CB',
  'rule-strong': '#C4BDAA',
  navy: {
    DEFAULT: '#12263F',
    hover: '#0C1C30',
  },
  teal: '#0F5E63',
  brass: '#8A6A2F',
  emerald: {
    DEFAULT: '#15803D',
    tint: '#F0FDF4',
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
        serif: ['"Newsreader"', 'Georgia', 'serif'],
        sans: ['"IBM Plex Sans"', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      fontSize: {
        xs: ['12px', { lineHeight: '16px' }],
        label: ['12px', { lineHeight: '16px', letterSpacing: '0.08em', fontWeight: '500' }],
        sm: ['14px', { lineHeight: '20px' }],
        base: ['16px', { lineHeight: '26px' }],
        lg: ['18px', { lineHeight: '24px', letterSpacing: '-0.01em' }],
        xl: ['22px', { lineHeight: '28px', letterSpacing: '-0.01em' }],
        '2xl': ['28px', { lineHeight: '34px', letterSpacing: '-0.01em' }],
        '3xl': ['34px', { lineHeight: '40px', letterSpacing: '-0.01em' }],
        hero: ['32px', { lineHeight: '36px', letterSpacing: '-0.01em', fontWeight: '600' }],
        '4xl': ['48px', { lineHeight: '52px', letterSpacing: '-0.01em', fontWeight: '600' }],
      },
      colors: {
        ...NEC_COLOR_TOKENS,
      },
      borderRadius: {
        DEFAULT: '6px',
        md: '6px',
        lg: '8px',
        xl: '8px',
      },
      boxShadow: {
        card: '0 1px 2px rgba(15, 23, 42, 0.04)',
        'card-hover': '0 2px 6px rgba(15, 23, 42, 0.06)',
      },
      transitionDuration: {
        150: '150ms',
        200: '200ms',
      },
    },
  },
  plugins: [],
};
