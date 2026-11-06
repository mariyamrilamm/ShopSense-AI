/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#fff5f7',
          100: '#ffe4ea',
          200: '#ffccd8',
          300: '#fba5bc',
          400: '#f67298',
          500: '#eb4677',
          600: '#d7285d',
          700: '#b51b4b',
          800: '#961940',
          900: '#7e1a39',
        },
        blush: {
          light: '#fff2f5',
          DEFAULT: '#ffdbe4',
          dark: '#fcaec1',
          bg: '#fdf1f3',
        },
        cream: {
          50: '#fdfbf9',
          100: '#faf6f0',
          200: '#f4ede1',
          300: '#ece1d0',
        },
      },
      fontFamily: {
        serif: ['Playfair Display', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        script: ['"Dancing Script"', '"Caveat"', 'cursive'],
      },
      boxShadow: {
        'soft': '0 4px 20px -2px rgba(235, 70, 119, 0.08)',
        'soft-lg': '0 10px 30px -4px rgba(235, 70, 119, 0.12)',
        'soft-xl': '0 20px 40px -6px rgba(235, 70, 119, 0.15)',
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.5rem',
        '4xl': '2rem',
      }
    },
  },
  plugins: [],
};
