/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['variant', [
    '&:where([data-cinema-theme="dark"], [data-cinema-theme="dark"] *)',
    '@media (prefers-color-scheme: dark) { &:not(:where([data-cinema-theme="light"], [data-cinema-theme="light"] *)) }',
  ]],
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#7311d4",
        },
        background: {
          light: '#dfe6ef',
          dark: '#191022',
        },
      },
      fontFamily: {
        display: ["Space Grotesk", "sans-serif"]
      },
      borderRadius: {
        DEFAULT: "0.25rem",
        lg: "0.5rem",
        xl: "0.75rem",
        full: "9999px"
      },
    },
  },
  plugins: [],
}
