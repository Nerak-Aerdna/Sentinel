/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        noc: {
          bg: '#0B0F19',
          surface: '#131A2A',
          inset: '#0E1422',
          border: '#1F2A44',
          borderBright: '#2D3E63',
          ok: '#10B981',
          warn: '#F59E0B',
          crit: '#EF4444',
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          'DejaVu Sans',
          'Liberation Sans',
          'system-ui',
          '-apple-system',
          'sans-serif',
        ],
        mono: [
          'JetBrains Mono',
          'DejaVu Sans Mono',
          'Liberation Mono',
          'SFMono-Regular',
          'Menlo',
          'monospace',
        ],
      },
    },
  },
  plugins: [],
};
