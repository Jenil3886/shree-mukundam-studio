export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ivory: '#F3F4F6',
        espresso: '#2B2118',
        gold: '#A58549',
        accent: '#765A22',
        paper: '#FFFFFF',
        low: '#F8F9FB',
        line: '#E3E6EB',
        muted: '#626976',
      },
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
