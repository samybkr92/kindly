import type { Config } from 'tailwindcss';

// Colours, radii and fonts all resolve through CSS variables so that a profile's
// `themePreset` (dark, beige, grey) can restyle an entire subtree by setting `data-theme` on a wrapper.
const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: 'rgb(var(--k-bg) / <alpha-value>)',
        surface: 'rgb(var(--k-surface) / <alpha-value>)',
        raised: 'rgb(var(--k-raised) / <alpha-value>)',
        ink: 'rgb(var(--k-ink) / <alpha-value>)',
        muted: 'rgb(var(--k-muted) / <alpha-value>)',
        line: 'rgb(var(--k-line) / <alpha-value>)',
        accent: 'rgb(var(--k-accent) / <alpha-value>)',
        like: 'rgb(var(--k-like) / <alpha-value>)',
      },
      fontFamily: {
        display: 'var(--k-font-display)',
        body: 'var(--k-font-body)',
      },
      borderRadius: {
        card: 'var(--k-radius-card)',
      },
      boxShadow: {
        card: 'var(--k-shadow-card)',
        float: 'var(--k-shadow-float)',
      },
    },
  },
  plugins: [],
};

export default config;
