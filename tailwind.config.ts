import type { Config } from "tailwindcss";
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: { DEFAULT: "#2448D8", container: "#F0EFFF", on: "#00228B" },
        accent: { DEFAULT: "#F4A340", container: "#FFEEDF", on: "#2B1700" },
        ivory: "#FAF9F6",
        ink: "#17191F",
        slate: { DEFAULT: "#64748B" },
        line: "#E2E2EA",
        outline: "#AAABB3",
        success: { DEFAULT: "#15803D", container: "#DCFCE7" },
        warning: { DEFAULT: "#B45309", container: "#FFEDD5" },
        danger: { DEFAULT: "#DC2626", container: "#FFEDEA" },
      },
      fontFamily: {
        sans: ["Outfit", "system-ui", "sans-serif"],
        brush: ["'Caveat Brush'", "cursive"],
      },
      borderRadius: { xl: "14px", "2xl": "20px" },
    },
  },
  plugins: [],
} satisfies Config;
