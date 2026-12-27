/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
      },
      colors: {
        primary: '#0F766E', // Teal-700
        'primary-dark': '#115E59', // Teal-800
        secondary: '#0D9488', // Teal-600
        'secondary-dark': '#0F766E', // Teal-700
        accent: '#0F766E', // Teal-700
        'accent-dark': '#115E59', // Teal-800
        'background-light': '#F8FAFC', // Slate-50
        'background-dark': '#0F172A', // Slate-900
      },
      keyframes: {
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
      },
      boxShadow: {
        'glass': '0 1px 3px 0 rgba(15, 23, 42, 0.08), 0 1px 2px -1px rgba(15, 23, 42, 0.04)',
        'glass-dark': '0 1px 3px 0 rgba(0, 0, 0, 0.4)',
      },
    },
  },
  plugins: [],
}
