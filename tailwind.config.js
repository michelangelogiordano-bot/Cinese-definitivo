/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        hanzi: ["Noto Sans SC", "PingFang SC", "Microsoft YaHei", "SimHei", "serif"]
      }
    },
  },
  plugins: [],
};
