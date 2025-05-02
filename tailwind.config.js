/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{html,ts}"],
  theme: {
    extend: {
      colors: {
        navy: {
          50: "#f8fafc",
          100: "#e2e8f0",
          200: "#cbd5e1",
          500: "#334155",
          800: "#1e293b",
          900: "#0f172a",
        },
        beige: {
          50: "#fdfaf6",
          100: "#f5f5dc",
          200: "#eae6d5",
        },
        gold: {
          400: "#e6c200",
          500: "#bfa100",
        },
        slate: {
          300: "#cbd5e1",
          600: "#475569",
        },
        white: "#ffffff",
      },
    },
  },
  plugins: [],
}






