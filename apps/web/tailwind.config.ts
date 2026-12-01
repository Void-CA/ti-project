import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#04070d',
          900: '#070c15',
          850: '#0a111d',
          800: '#0d1624',
          700: '#142032',
          600: '#1c2b42',
        },
        accent: {
          DEFAULT: '#22d3ee',
          soft: '#67e8f9',
          dim: '#0e7490',
        },
        mint: '#34d399',
        amber: '#fbbf24',
        rose: '#fb7185',
        violet: '#a78bfa',
      },
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono Variable"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        panel: '0 24px 70px -35px rgba(0, 0, 0, 0.95)',
        glow: '0 0 34px -12px rgba(34, 211, 238, 0.55)',
      },
      keyframes: {
        pulseSlow: {
          '0%, 100%': { opacity: '1', transform: 'scale(1)' },
          '50%': { opacity: '0.55', transform: 'scale(1.35)' },
        },
        scan: {
          '0%': { transform: 'translateY(-10%)', opacity: '0' },
          '10%': { opacity: '0.7' },
          '100%': { transform: 'translateY(720px)', opacity: '0' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-6px)' },
        },
        gridDrift: {
          '0%': { backgroundPosition: '0 0, 0 0' },
          '100%': { backgroundPosition: '38px 38px, 38px 38px' },
        },
      },
      animation: {
        'pulse-slow': 'pulseSlow 3.2s ease-in-out infinite',
        scan: 'scan 7s linear infinite',
        float: 'float 5s ease-in-out infinite',
        'grid-drift': 'gridDrift 18s linear infinite',
      },
    },
  },
  plugins: [],
} satisfies Config;
