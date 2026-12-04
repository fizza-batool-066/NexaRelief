/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#FFFFFF',
        softgreen: '#E8F5E9',
        primary: '#2E7D32',
        olive: '#556B2F',
        darktext: '#374151',
        graytext: '#6B7280',
      },
      fontFamily: {
        sans: ['Outfit', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        soft: '0 4px 20px rgba(46, 125, 50, 0.08)',
        card: '0 2px 12px rgba(15, 23, 42, 0.05)',
      },
    },
  },
  plugins: [],
}
