import type { Config } from 'tailwindcss';

/**
 * Design tokens for WorshipCastBGC.
 *
 * Deep plum surfaces, gold for the next thing to press, and one jewel color per library
 * section (songs, Bible, presentations, media, services), like panes of stained glass.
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
          950: '#170f20',
          900: '#1f152b',
          850: '#2a1d3a',
          800: '#37274b',
          750: '#44315c',
          700: '#574170',
          600: '#735a91',
        },
        // Dark text for gold and other bright fills.
        ink: '#23142f',
        accent: {
          300: '#ffe19a',
          400: '#fbcb55',
          // Always with ink text, never white.
          500: '#f5b930',
          600: '#ffcb52',
          700: '#c78f14',
        },
        // The selected item in a menu or list.
        iris: {
          500: '#6b46b0',
        },
        // One color per section: "pane" is a fill, "icon" is for icons on plum.
        pane: {
          songs: '#f5b930',
          bible: '#14746f',
          slides: '#7644c0',
          media: '#2860c4',
          service: '#a83279',
        },
        icon: {
          songs: '#fbcb55',
          bible: '#5fd6cd',
          slides: '#c3a5ff',
          media: '#93bcff',
          service: '#ff9fd2',
        },
        content: {
          DEFAULT: '#f9f5fd',
          muted: '#d2c6e0',
          faint: '#b5a5c9',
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
