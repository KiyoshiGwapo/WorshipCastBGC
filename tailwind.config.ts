import type { Config } from 'tailwindcss';

/**
 * Design tokens for WorshipCastBGC.
 *
 * Deep ocean slate surfaces, bright aqua for the next thing to press, and one color per library
 * section (songs, Bible, presentations, media, services). No purple (user, 2026-12-28).
 * Volunteers of every age use this in a dim room, so text keeps at least 4.5:1 contrast on
 * every surface. Red means "on air" or destructive, orange means a warning. Colors never
 * carry a meaning alone; there is always a word. Keep colors here, not in components.
 */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        surface: {
          950: '#0a1118',
          900: '#0f1923',
          850: '#15222e',
          800: '#1d2e3c',
          750: '#273c4d',
          700: '#34505f',
          600: '#4a6a80',
        },
        // Dark text for aqua and other bright fills.
        ink: '#05202a',
        accent: {
          300: '#a5f0fb',
          400: '#5ce1f5',
          // Always with ink text, never white.
          500: '#22d0ea',
          600: '#4adcf2',
          700: '#0e94a9',
        },
        // The selected item in a menu or list.
        selected: {
          500: '#14708c',
        },
        // One color per section: "pane" is a fill, "icon" is for icons on slate.
        pane: {
          songs: '#22d0ea',
          bible: '#0b7a5c',
          slides: '#c2492a',
          media: '#2a62cf',
          service: '#f2b63c',
        },
        icon: {
          songs: '#5ce1f5',
          bible: '#4fdcae',
          slides: '#ff9b7d',
          media: '#8fbcff',
          service: '#ffc857',
        },
        content: {
          DEFAULT: '#f4fafc',
          muted: '#c3d3dd',
          faint: '#9bb0be',
        },
        live: {
          300: '#ffb3b9',
          400: '#ff8a93',
          500: '#d92d3c',
          600: '#b91c2c',
        },
        warn: {
          300: '#ffb98f',
          500: '#ee7a3a',
        },
        ok: {
          400: '#5edcb0',
          500: '#1fb58a',
        },
      },
      fontSize: {
        // Smallest size in the app. Nothing an operator has to read goes below it.
        caption: ['12.5px', { lineHeight: '1.45' }],
        xs: ['13px', { lineHeight: '1.45' }],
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
