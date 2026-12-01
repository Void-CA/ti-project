import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#f3f5f7',
        surface: '#ffffff',
        line: '#d7dee6',
        ink: {
          DEFAULT: '#1f2937',
          muted: '#5b6776',
          soft: '#8a95a3',
          strong: '#111827',
        },
        brand: {
          DEFAULT: '#1f4e79',
          dark: '#173a5a',
          light: '#e8f0f8',
          border: '#bdd0e2',
        },
        ok: {
          DEFAULT: '#15803d',
          bg: '#f0fdf4',
          border: '#bbf7d0',
        },
        warn: {
          DEFAULT: '#b45309',
          bg: '#fffbeb',
          border: '#fde68a',
        },
        danger: {
          DEFAULT: '#b91c1c',
          bg: '#fef2f2',
          border: '#fecaca',
        },
        info: {
          DEFAULT: '#1d4ed8',
          bg: '#eff6ff',
          border: '#bfdbfe',
        },
        temp: '#b45309',
        hum: '#0e7490',
        occ: '#6d28d9',
        power: '#1f4e79',
      },
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono Variable"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(15, 23, 42, 0.06)',
      },
    },
  },
  plugins: [],
} satisfies Config;
