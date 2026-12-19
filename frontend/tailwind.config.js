/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        saaya: {
          50: '#fdf8f3',
          100: '#faeeda',
          200: '#f5d9b5',
          300: '#edbb81',
          400: '#e4924d',
          500: '#db7326',
          600: '#c75a1d',
          700: '#a0441b',
          800: '#82371d',
          900: '#6a2f1a',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}