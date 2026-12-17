/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        midnight: {
          DEFAULT: '#14283F',
          deep: '#0D1C2E',
          soft: '#1F3A57',
          muted: '#3A5470',
        },
        frost: {
          DEFAULT: '#DCECF5',
          light: '#EFF7FC',
          deep: '#B8D6E8',
        },
        ivory: {
          DEFAULT: '#FFF8ED',
          paper: '#FFFDF9',
          warm: '#F6EAD7',
        },
        pine: {
          DEFAULT: '#285C4D',
          dark: '#1D463A',
          soft: '#E3F0EB',
        },
        cranberry: {
          DEFAULT: '#B83A46',
          dark: '#942A35',
          soft: '#FCEBED',
        },
        'amber-gold': {
          DEFAULT: '#E8AE52',
          dark: '#C98A28',
          soft: '#FDF3DF',
        },
      },
      fontFamily: {
        display: ['"Fraunces"', 'Georgia', 'Cambria', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        storybook: '0 8px 28px -8px rgba(20, 40, 63, 0.12), 0 2px 6px -1px rgba(20, 40, 63, 0.06)',
        'storybook-hover':
          '0 14px 36px -10px rgba(20, 40, 63, 0.18), 0 4px 10px -2px rgba(20, 40, 63, 0.08)',
        'lantern-glow': '0 0 24px rgba(232, 174, 82, 0.35)',
      },
      borderRadius: {
        '2xl': '1.125rem',
        '3xl': '1.5rem',
      },
    },
  },
  plugins: [],
};
