/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        base: "#0a0d0c",
        surface: {
          DEFAULT: "#111715",
          elevated: "#16201c",
          hover: "#1c2823",
        },
        line: {
          DEFAULT: "#223029",
          strong: "#2f4339",
        },
        brand: {
          DEFAULT: "#10b981",
          hover: "#34d399",
          subtle: "rgba(16, 185, 129, 0.12)",
        },
        ink: {
          DEFAULT: "#f3f6f4",
          muted: "#9ca3af",
          dim: "#6b7280",
        },
      },
      fontFamily: {
        sans: [
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
      },
    },
  },
  plugins: [],
};
