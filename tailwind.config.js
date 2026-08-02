/** @type {import('tailwindcss').Config} */
module.exports = {
  // Indique onde estão os arquivos do seu projeto
  content: [
    "./App.{js,jsx,ts,tsx}",
    "./app/**/*.{js,jsx,ts,tsx}",
    "./components/**/*.{js,jsx,ts,tsx}",
  ],
  presets: [require("nativewind/preset")], // <-- ESTA LINHA É A QUE FALTAVA
  theme: {
    extend: {},
  },
  plugins: [],
};