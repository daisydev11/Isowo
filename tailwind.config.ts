import type { Config } from 'tailwindcss'
import animate from 'tailwindcss-animate'

const token = (name: string) => `hsl(var(--${name}) / <alpha-value>)`

export default {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Instrument Sans"', 'ui-sans-serif', 'system-ui', '-apple-system', '"Segoe UI"', 'sans-serif'],
      },
      fontSize: {
        display: ['60px', { lineHeight: '62px', letterSpacing: '-1.8px', fontWeight: '700' }],
        'display-sm': ['36px', { lineHeight: '40px', letterSpacing: '-1px', fontWeight: '700' }],
        lead: ['19px', { lineHeight: '28.5px' }],
        eyebrow: ['12px', { lineHeight: '18px', letterSpacing: '0.8px', fontWeight: '600' }],
        'card-title': ['18px', { lineHeight: '27px', fontWeight: '600' }],
        'page-title': ['30px', { lineHeight: '36px', letterSpacing: '-0.5px', fontWeight: '700' }],
      },
      colors: {
        background: token('background'),
        foreground: token('foreground'),
        card: { DEFAULT: token('card'), border: token('card-border'), foreground: token('foreground') },
        popover: { DEFAULT: token('popover'), foreground: token('foreground') },
        border: token('border'),
        sidebar: { DEFAULT: token('sidebar'), border: token('sidebar-border'), accent: token('sidebar-accent') },
        muted: { DEFAULT: token('muted'), foreground: token('muted-foreground') },
        input: token('input'),
        primary: { DEFAULT: token('primary'), foreground: token('primary-foreground'), soft: token('primary-soft') },
        ring: token('primary'),
        destructive: { DEFAULT: token('destructive'), foreground: '#fff' },
        success: token('success'),
        warning: token('warning'),
        ink: '#1A1430',
        body: '#3F3A52',
        panel: '#17112B',
        cream: '#FDF4E3',
      },
      keyframes: {
        'accordion-down': { from: { height: '0' }, to: { height: 'var(--radix-accordion-content-height)' } },
        'accordion-up': { from: { height: 'var(--radix-accordion-content-height)' }, to: { height: '0' } },
        'collapsible-down': { from: { height: '0' }, to: { height: 'var(--radix-collapsible-content-height)' } },
        'collapsible-up': { from: { height: 'var(--radix-collapsible-content-height)' }, to: { height: '0' } },
      },
      animation: {
        'accordion-down': 'accordion-down 200ms ease-out',
        'accordion-up': 'accordion-up 200ms ease-out',
        'collapsible-down': 'collapsible-down 200ms ease-out',
        'collapsible-up': 'collapsible-up 200ms ease-out',
      },
    },
  },
  plugins: [animate],
} satisfies Config
