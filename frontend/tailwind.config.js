/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      colors: {
        canvas: '#EEF3F8',
        surface: '#FFFFFF',
        border: '#D7E1EC',
        primary: {
          DEFAULT: '#0F766E',
          hover: '#0D5F58',
          dark: '#0B434B',
          tint: '#E6F7F5',
        },
        skyaccent: {
          DEFAULT: '#0284C7',
          tint: '#E0F2FE',
        },
        accent: {
          DEFAULT: '#D97706',
          tint: '#FEF3C7',
          border: '#FCD34D',
        },
        success: {
          DEFAULT: '#059669',
          tint: '#ECFDF5',
          border: '#A7F3D0',
        },
        danger: {
          DEFAULT: '#DC2626',
          tint: '#FEF2F2',
          border: '#FECACA',
        },
        ink: {
          DEFAULT: '#0F172A',
          secondary: '#334155',
          muted: '#64748B',
        },
      },
      boxShadow: {
        card: '0 1px 3px rgba(15, 23, 42, 0.06), 0 4px 12px rgba(15, 23, 42, 0.04)',
        'card-hover': '0 6px 16px rgba(15, 23, 42, 0.09), 0 2px 6px rgba(15, 118, 110, 0.06)',
      },
      transitionDuration: {
        150: '150ms',
        200: '200ms',
      },
    },
  },
  plugins: [],
};
