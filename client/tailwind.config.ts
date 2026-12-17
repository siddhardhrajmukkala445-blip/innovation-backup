import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        agri: {
          50: '#f2f9f1',
          100: '#e0f1de',
          200: '#c2e3bf',
          300: '#94ce90',
          400: '#5eb25a',
          500: '#399636',
          600: '#297927',
          700: '#226021',
          800: '#1e4d1e',
          900: '#193f1a',
          950: '#0c220d',
        },
        earth: {
          50: '#faf7f2',
          100: '#f2ece0',
          200: '#e4d6bd',
          300: '#d1ba92',
          400: '#be9a65',
          500: '#ad8044',
          600: '#936738',
          700: '#76502f',
          800: '#62432b',
          900: '#533927',
        },
        harvest: {
          100: '#fef3c7',
          500: '#eab308',
          600: '#ca8a04',
          700: '#a16207',
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          'Noto Sans',
          'Noto Sans Telugu',
          'Noto Sans Devanagari',
          'Noto Sans Tamil',
          'Noto Sans Kannada',
          'system-ui',
          'sans-serif',
        ],
      },
      boxShadow: {
        card: '0 2px 6px rgba(12, 34, 13, 0.06), 0 12px 24px -10px rgba(25, 63, 26, 0.1)',
        'card-3d':
          '0 1px 0 rgba(255, 255, 255, 0.85) inset, 0 8px 20px -8px rgba(25, 63, 26, 0.16), 0 20px 40px -20px rgba(12, 34, 13, 0.18)',
        elevated:
          '0 14px 32px -10px rgba(25, 63, 26, 0.22), 0 6px 14px -6px rgba(25, 63, 26, 0.12)',
        'orb-3d':
          '0 14px 28px -6px rgba(25, 96, 33, 0.45), inset 0 4px 8px rgba(255, 255, 255, 0.45), inset 0 -6px 12px rgba(12, 34, 13, 0.35)',
      },
      keyframes: {
        'fade-in-up': {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'pulse-soft': {
          '0%, 100%': { transform: 'scale(1)', opacity: '1' },
          '50%': { transform: 'scale(1.04)', opacity: '0.94' },
        },
        'float-3d': {
          '0%, 100%': { transform: 'translate3d(0, 0, 0)' },
          '50%': { transform: 'translate3d(0, -8px, 12px)' },
        },
        'float-slow': {
          '0%, 100%': { transform: 'translate3d(0, 0, 0) rotate(0deg)' },
          '50%': { transform: 'translate3d(0, -6px, 8px) rotate(1.5deg)' },
        },
        'sonar-ping': {
          '0%': { transform: 'scale(0.95)', opacity: '0.75' },
          '75%, 100%': { transform: 'scale(1.45)', opacity: '0' },
        },
      },
      animation: {
        'fade-in-up': 'fade-in-up 0.35s ease-out both',
        'pulse-soft': 'pulse-soft 2.6s ease-in-out infinite',
        'float-3d': 'float-3d 4.2s ease-in-out infinite',
        'float-slow': 'float-slow 5.5s ease-in-out infinite',
        'sonar-ping': 'sonar-ping 2.2s cubic-bezier(0, 0, 0.2, 1) infinite',
      },
    },
  },
  plugins: [],
};

export default config;
