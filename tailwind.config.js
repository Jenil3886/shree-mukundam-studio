export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: Object.fromEntries(
        [
          'workspace',
          'surface',
          'surface-muted',
          'ink',
          'muted',
          'line',
          'control-line',
          'accent',
          'focus',
          'selected',
          'selected-ink',
          'action',
          'action-hover',
          'action-ink',
          'overlay',
          'canvas',
          'success',
          'success-surface',
          'success-line',
          'danger',
          'danger-surface',
          'danger-line',
        ].map((name) => [name, `rgb(var(--${name}) / <alpha-value>)`]),
      ),
      fontFamily: {
        sans: [
          'DM Sans',
          'Noto Sans Gujarati',
          'Gujarati Sangam MN',
          'Nirmala UI',
          'sans-serif',
        ],
        display: [
          'Cormorant Garamond',
          'Noto Sans Gujarati',
          'Gujarati Sangam MN',
          'Nirmala UI',
          'serif',
        ],
      },
    },
  },
};
