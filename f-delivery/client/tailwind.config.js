/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#FFF1ED',
          100: '#FFE0D6',
          200: '#FFC2AE',
          300: '#FF9C7C',
          400: '#FF7550',
          500: '#FF472E',
          600: '#EE2E12',
          700: '#C6220B',
          800: '#9E1D0C',
          900: '#7E1B0E',
        },
        ink: {
          900: '#19191C',
          700: '#36363C',
          500: '#6B6B72',
          300: '#B4B4BB',
          100: '#F2F2F4',
        },
      },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'Inter', 'Helvetica', 'Arial', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(16,16,20,.06), 0 8px 24px -12px rgba(16,16,20,.12)',
        float: '0 12px 32px -8px rgba(255,71,46,.45)',
      },
      keyframes: {
        pop: { '0%': { transform: 'scale(.92)', opacity: '0' }, '100%': { transform: 'scale(1)', opacity: '1' } },
        slideUp: { '0%': { transform: 'translateY(16px)', opacity: '0' }, '100%': { transform: 'translateY(0)', opacity: '1' } },
      },
      animation: {
        pop: 'pop .18s ease-out',
        slideUp: 'slideUp .22s ease-out',
      },
    },
  },
  plugins: [],
};
