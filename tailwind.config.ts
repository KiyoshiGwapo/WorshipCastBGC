import type { Config } from 'tailwindcss';

/**
 * Design tokens for WorshipCastBGC.
 * Keep colors here instead of scattering raw hex values through components.
 */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        surface: {
          950: '#05080f',
          900: '#080d18',
          850: '#0c1322',
          800: '#101a2c',
          750: '#152238',
          700: '#1b2b45',
          600: '#25395a',
        },
        accent: {
          300: '#ffd27a',
          400: '#f7c15c',
          500: '#f0ad3c',
          600: '#d8902a',
          700: '#a86e1d',
        },
        content: {
          DEFAULT: '#e8eef8',
          muted: '#8fa1bb',
          faint: '#61718a',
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
        panel: '0 1px 0 rgba(255,255,255,0.04) inset, 0 12px 30px rgba(0,0,0,0.35)',
        glow: '0 0 0 1px rgba(240,173,60,0.35), 0 0 24px rgba(240,173,60,0.18)',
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
        'fade-in': 'fadeIn 200ms ease-out',
        'slide-in': 'slideIn 260ms ease-out',
        'zoom-in': 'zoomIn 220ms ease-out',
      },
    },
  },
  plugins: [],
} satisfies Config;
