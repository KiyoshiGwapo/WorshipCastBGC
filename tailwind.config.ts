import type { Config } from 'tailwindcss';

/**
 * Design tokens for WorshipCastBGC.
 *
 * The palette is deliberately neutral: graphite surfaces with a single emerald accent,
 * so nothing in the interface reads blue/violet. Red is reserved for "on air" and
 * destructive actions, amber only for warnings. Keep colors here instead of scattering
 * raw hex values through components.
 */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        surface: {
          950: '#090a0c',
          900: '#0d0f12',
          850: '#12151a',
          800: '#181c22',
          750: '#1e232a',
          700: '#262c35',
          600: '#39414c',
        },
        accent: {
          300: '#6ee7b7',
          400: '#34d399',
          500: '#10b981',
          600: '#059669',
          700: '#047857',
        },
        content: {
          DEFAULT: '#e9ecf1',
          muted: '#9aa3af',
          faint: '#6a7380',
        },
        live: {
          400: '#fb7185',
          500: '#ef4444',
          600: '#dc2626',
        },
        ok: {
          400: '#4ade80',
          500: '#22c55e',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Segoe UI', 'system-ui', 'sans-serif'],
        serif: ['Merriweather', 'Georgia', 'serif'],
        display: ['Oswald', 'Impact', 'Arial Narrow', 'sans-serif'],
        mono: ['JetBrains Mono', 'Consolas', 'monospace'],
      },
      boxShadow: {
        panel:
          'inset 0 1px 0 rgba(255,255,255,0.035), 0 1px 2px rgba(0,0,0,0.35), 0 18px 40px -24px rgba(0,0,0,0.75)',
        pop: '0 20px 50px -20px rgba(0,0,0,0.8), 0 2px 8px rgba(0,0,0,0.35)',
        glow: '0 0 0 1px rgba(16,185,129,0.35), 0 8px 28px -8px rgba(16,185,129,0.35)',
      },
      keyframes: {
        fadeIn: { from: { opacity: '0' }, to: { opacity: '1' } },
        slideIn: {
          from: { opacity: '0', transform: 'translateX(24px)' },
          to: { opacity: '1', transform: 'translateX(0)' },
        },
        zoomIn: {
          from: { opacity: '0', transform: 'scale(0.96)' },
          to: { opacity: '1', transform: 'scale(1)' },
        },
      },
      animation: {
        'fade-in': 'fadeIn 180ms ease-out',
        'slide-in': 'slideIn 240ms ease-out',
        'zoom-in': 'zoomIn 200ms ease-out',
      },
    },
  },
  plugins: [],
} satisfies Config;
