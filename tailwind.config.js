export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ivory: '#F7F3E9',
        espresso: '#2B2118',
        gold: '#A58549',
        accent: '#765A22',
        paper: '#FEFCF7',
        low: '#F4F0E6',
        line: '#D5C3B5',
        muted: '#51443A',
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
