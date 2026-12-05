/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        serif: ['"Source Serif 4"', 'Georgia', 'Cambria', 'Times New Roman', 'serif'],
        sans: [
          'Inter',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        canvas: '#F7F6F2',
        stone: '#F2F0EA',
        surface: '#FFFFFF',
        border: '#DCD9D0',
        'border-subtle': '#E4E1D8',
        navy: {
          DEFAULT: '#163052',
          hover: '#10243E',
          dark: '#0F223A',
          tint: '#EFF3F8',
        },
        primary: {
          DEFAULT: '#163052',
          hover: '#10243E',
          dark: '#0F223A',
          tint: '#EFF3F8',
        },
        forest: {
          DEFAULT: '#15803D',
          tint: '#F0FDF4',
          border: '#BBF7D0',
        },
        accent: {
          DEFAULT: '#92400E',
          tint: '#FEFCE8',
          border: '#FDE68A',
        },
        success: {
          DEFAULT: '#15803D',
          tint: '#F0FDF4',
          border: '#BBF7D0',
        },
        danger: {
          DEFAULT: '#B91C1C',
          tint: '#FEF2F2',
          border: '#FECACA',
        },
        ink: {
          DEFAULT: '#18181B',
          secondary: '#475569',
          muted: '#64748B',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgba(15, 23, 42, 0.04)',
        'card-hover': '0 4px 12px rgba(15, 23, 42, 0.05)',
      },
      transitionDuration: {
        150: '150ms',
        200: '200ms',
      },
    },
  },
  plugins: [],
};
