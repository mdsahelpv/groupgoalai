import type { Config } from "tailwindcss";

export default {
  content: ["./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#6C5CE7",
          light: "#A29BFE",
          dark: "#5A4BD1",
        },
        secondary: {
          DEFAULT: "#00B894",
          light: "#55EFC4",
        },
        accent: {
          DEFAULT: "#FDCB6E",
          dark: "#F9CA24",
        },
        danger: {
          DEFAULT: "#E17055",
          light: "#FC5C65",
        },
        info: {
          DEFAULT: "#74B9FF",
        },
        muted: {
          DEFAULT: "#ADB5BD",
        },
        surface: {
          DEFAULT: "#FFFFFF",
          secondary: "#F8F9FA",
          tertiary: "#F1F3F5",
        },
        border: {
          DEFAULT: "#E9ECEF",
        },
        text: {
          DEFAULT: "#1A1A2E",
          secondary: "#6C757D",
          tertiary: "#ADB5BD",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"],
      },
      borderRadius: {
        DEFAULT: "8px",
      },
    },
  },
  plugins: [],
} satisfies Config;
