import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // ---- Neumorphic substrate -------------------------------------------
        // El lienzo y las superficies comparten el mismo tono para que la luz
        // (blanco) y la sombra (azul grisáceo) puedan esculpir el relieve.
        canvas: '#EAF1F2',
        surface: '#EDF3F3',
        line: '#CFDDE7',
        neo: {
          base: '#EAF1F2',
          surface: '#EDF3F3',
          raised: '#F6FAFC',
          sunken: '#DEE7E9',
          shade: '#C8D3D5',
          light: '#FFFFFF',
          edge: '#CFDDE7',
        },

        // ---- Ink ------------------------------------------------------------
        ink: {
          DEFAULT: '#17303D',
          muted: '#4B6876',
          soft: '#7C93A0',
          strong: '#0E2430',
        },

        // ---- Brand ----------------------------------------------------------
        brand: {
          DEFAULT: '#3D97BC',
          dark: '#2C7B9D',
          deeper: '#1B5E7D',
          light: '#D9EBF3',
          border: '#A9D0E0',
        },

        // ---- Cream accent ---------------------------------------------------
        cream: {
          DEFAULT: '#FFFBD5',
          soft: '#FFFEEA',
          deep: '#F2E9A6',
          border: '#E9DFA4',
          ink: '#6B5F12',
        },

        // ---- Semantic states (rojo / ámbar / verde se conservan) ------------
        ok: {
          DEFAULT: '#1B7F4B',
          bg: '#E4F5EA',
          border: '#B4E3C7',
        },
        warn: {
          DEFAULT: '#B26A00',
          bg: '#FFF4DB',
          border: '#F2D69B',
        },
        danger: {
          DEFAULT: '#C03A3A',
          bg: '#FCE8E8',
          border: '#F3BFBF',
        },
        info: {
          DEFAULT: '#2B6FA8',
          bg: '#E3EFF8',
          border: '#B6D3EA',
        },

        // ---- Data accents ---------------------------------------------------
        temp: '#D98324',
        hum: '#2E8FA8',
        occ: '#7C5BC7',
        power: '#3D97BC',
      },

      fontFamily: {
        // Títulos y textos principales
        display: ['"Robox Std"', '"Elemental Type - Robox Std"', 'Chillax', 'sans-serif'],
        // Texto secundario, subtítulos y números secundarios
        sans: ['Chillax', '"Inter Variable"', 'system-ui', 'sans-serif'],
        // Números principales
        numeric: ['Toreno', 'Chillax', 'system-ui', 'sans-serif'],
        // Cadenas técnicas (correos, códigos, ids): se quedan en mono legible
        mono: ['"JetBrains Mono Variable"', 'ui-monospace', 'monospace'],
      },

      fontSize: {
        '2xs': ['10px', { lineHeight: '14px' }],
      },

      letterSpacing: {
        eyebrow: '0.16em',
      },

      borderRadius: {
        sm: '6px',
        DEFAULT: '10px',
        md: '12px',
        lg: '16px',
        xl: '20px',
        '2xl': '24px',
        '3xl': '30px',
      },

      // Doble luz: highlight blanco arriba-izquierda, sombra azulada abajo-derecha.
      boxShadow: {
        card: '7px 7px 16px rgba(200, 211, 213, 0.95), -7px -7px 16px rgba(255, 255, 255, 1)',
        'neo-xs': '2px 2px 6px rgba(200, 211, 213, 0.9), -2px -2px 6px rgba(255, 255, 255, 1)',
        'neo-sm': '5px 5px 11px rgba(200, 211, 213, 0.9), -5px -5px 11px rgba(255, 255, 255, 1)',
        'neo-md': '7px 7px 16px rgba(200, 211, 213, 0.95), -7px -7px 16px rgba(255, 255, 255, 1)',
        'neo-lg': '12px 12px 26px rgba(200, 211, 213, 1), -12px -12px 26px rgba(255, 255, 255, 1)',
        'neo-xl': '18px 18px 44px rgba(197, 208, 211, 1), -18px -18px 44px rgba(255, 255, 255, 1)',
        'neo-hover':
          '10px 10px 22px rgba(198, 210, 212, 0.95), -10px -10px 22px rgba(255, 255, 255, 1)',
        'neo-inset-sm':
          'inset 2px 2px 5px rgba(200, 211, 213, 0.95), inset -2px -2px 5px rgba(255, 255, 255, 0.95)',
        'neo-inset':
          'inset 5px 5px 11px rgba(200, 211, 213, 0.95), inset -5px -5px 11px rgba(255, 255, 255, 0.95)',
        'neo-inset-lg':
          'inset 9px 9px 20px rgba(197, 208, 211, 1), inset -9px -9px 20px rgba(255, 255, 255, 1)',
        'neo-pressed':
          'inset 3px 3px 7px rgba(190, 203, 206, 1), inset -3px -3px 7px rgba(255, 255, 255, 0.95)',
        'sidebar-inset':
          'inset 2px 2px 5px rgba(17, 61, 79, 0.2), inset -2px -2px 5px rgba(255, 255, 255, 0.08)',
        'sidebar-active':
          '5px 5px 12px rgba(17, 61, 79, 0.3), -3px -3px 9px rgba(255, 255, 255, 0.12)',
        'neo-ring': '0 0 0 1px rgba(255, 255, 255, 0.7), 0 10px 26px rgba(148, 168, 182, 0.35)',
        'brand-glow': '0 10px 26px rgba(61, 151, 188, 0.35)',
        'brand-glow-lg': '0 18px 44px rgba(61, 151, 188, 0.42)',
        'cream-glow': '0 10px 26px rgba(242, 233, 166, 0.65)',
        'inner-hair': 'inset 0 0 0 1px rgba(255, 255, 255, 0.65)',
      },

      transitionTimingFunction: {
        soft: 'cubic-bezier(0.22, 0.61, 0.36, 1)',
        spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
      },

      transitionDuration: {
        400: '400ms',
      },

      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translate3d(0, 18px, 0) scale(0.985)' },
          '100%': { opacity: '1', transform: 'translate3d(0, 0, 0) scale(1)' },
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'fade-left': {
          '0%': { opacity: '0', transform: 'translate3d(-14px, 0, 0)' },
          '100%': { opacity: '1', transform: 'translate3d(0, 0, 0)' },
        },
        'pop-in': {
          '0%': { opacity: '0', transform: 'scale(0.94)' },
          '65%': { opacity: '1', transform: 'scale(1.015)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        'float-y': {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-7px)' },
        },
        'pulse-ring': {
          '0%': { transform: 'scale(0.85)', opacity: '0.65' },
          '70%': { transform: 'scale(2.1)', opacity: '0' },
          '100%': { transform: 'scale(2.1)', opacity: '0' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        'sheen-sweep': {
          '0%': { transform: 'translateX(-130%) skewX(-18deg)' },
          '100%': { transform: 'translateX(230%) skewX(-18deg)' },
        },
        drift: {
          '0%, 100%': { transform: 'translate3d(0, 0, 0) scale(1)' },
          '33%': { transform: 'translate3d(3%, -4%, 0) scale(1.06)' },
          '66%': { transform: 'translate3d(-3%, 3%, 0) scale(0.97)' },
        },
        breathe: {
          '0%, 100%': { boxShadow: '0 0 0 0 rgba(61, 151, 188, 0.35)' },
          '50%': { boxShadow: '0 0 0 8px rgba(61, 151, 188, 0)' },
        },
        'spin-slow': {
          to: { transform: 'rotate(360deg)' },
        },
        'iso-rise': {
          '0%': { opacity: '0', transform: 'translate3d(0, 26px, 0) scale(0.97)' },
          '100%': { opacity: '1', transform: 'translate3d(0, 0, 0) scale(1)' },
        },
        sway: {
          '0%, 100%': { transform: 'rotate(-1.1deg)' },
          '50%': { transform: 'rotate(1.1deg)' },
        },
        halo: {
          '0%, 100%': { opacity: '0.35', transform: 'scale(1)' },
          '50%': { opacity: '0.7', transform: 'scale(1.07)' },
        },
        aurora: {
          '0%, 100%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
        },
        pop: {
          '0%': { opacity: '0', transform: 'scale(0.9)' },
          '60%': { opacity: '1', transform: 'scale(1.03)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        'dash-draw': {
          to: { strokeDashoffset: '0' },
        },
      },

      animation: {
        'fade-up': 'fade-up 0.62s cubic-bezier(0.22, 0.61, 0.36, 1) both',
        'fade-in': 'fade-in 0.5s ease-out both',
        'fade-left': 'fade-left 0.5s cubic-bezier(0.22, 0.61, 0.36, 1) both',
        'pop-in': 'pop-in 0.42s cubic-bezier(0.34, 1.56, 0.64, 1) both',
        'float-y': 'float-y 6s ease-in-out infinite',
        'pulse-ring': 'pulse-ring 2.4s cubic-bezier(0.22, 0.61, 0.36, 1) infinite',
        shimmer: 'shimmer 2.4s linear infinite',
        'sheen-sweep': 'sheen-sweep 1.1s cubic-bezier(0.22, 0.61, 0.36, 1)',
        drift: 'drift 26s ease-in-out infinite',
        breathe: 'breathe 3s ease-in-out infinite',
        'spin-slow': 'spin-slow 18s linear infinite',
        'iso-rise': 'iso-rise 0.8s cubic-bezier(0.22, 0.61, 0.36, 1) both',
        sway: 'sway 7s ease-in-out infinite',
        halo: 'halo 4.5s ease-in-out infinite',
        aurora: 'aurora 18s ease-in-out infinite',
        pop: 'pop 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) both',
        'dash-draw': 'dash-draw 2.4s cubic-bezier(0.22, 0.61, 0.36, 1) forwards',
      },

      backgroundImage: {
        sheen:
          'linear-gradient(100deg, transparent 0%, rgba(255,255,255,0.65) 45%, transparent 70%)',
        'neo-grain':
          'radial-gradient(circle at 18% 12%, rgba(255,255,255,0.9), transparent 42%), radial-gradient(circle at 82% 88%, rgba(61,151,188,0.10), transparent 48%)',
      },
    },
  },
  plugins: [],
} satisfies Config;
