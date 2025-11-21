/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./public/**/*.{html,js}",
    "./server/**/*.js"
  ],
  theme: {
    extend: {
      colors: {
        brand: { blue: "#1e88e5", orange: "#ff6d00" }
      },
      boxShadow: { card: "0 10px 30px rgba(0,0,0,0.06)" }
    },
  },
  plugins: [],
}