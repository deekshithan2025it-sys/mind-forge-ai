// Colours are read from CSS variables (see src/index.css), so one set of class names
// works in both the dark and light themes. Variables are space-separated RGB triplets,
// which lets Tailwind's opacity modifiers work (for example bg-accent/15).
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        'on-accent': v('on-accent'),
        canvas: v('canvas'),
        surface: v('surface'),
        'surface-2': v('surface-2'),
        line: v('line'),
        fg: v('fg'),
        'fg-muted': v('fg-muted'),
        'fg-subtle': v('fg-subtle'),
        accent: v('accent'),
        'accent-strong': v('accent-strong'),
        success: v('success'),
        warning: v('warning'),
        danger: v('danger'),
      },
      fontFamily: {
        sans: ['Inter', '"Segoe UI"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgb(0 0 0 / 0.18), 0 10px 30px -14px rgb(0 0 0 / 0.45)',
      },
    },
  },
  plugins: [],
};
