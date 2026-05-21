/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "sans-serif",
        ],
      },
      boxShadow: {
        panel: "0 20px 60px rgba(35, 43, 61, 0.08), 0 8px 20px rgba(35, 43, 61, 0.04)",
        soft: "0 10px 30px rgba(35, 43, 61, 0.06), 0 4px 10px rgba(35, 43, 61, 0.03)",
        glow: "0 0 20px rgba(16, 185, 129, 0.15)",
      },
      borderRadius: {
        xl: "0.875rem",
        "2xl": "1rem",
      },
    },
  },
  plugins: [],
};
