import type { Config } from "tailwindcss";
const color = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: { DEFAULT: color("primary"), container: color("primary-container"), on: color("primary-on"), button: color("primary-button"), hover: color("primary-hover") },
        accent: { DEFAULT: "#F4A340", container: "#FFEEDF", on: "#2B1700" },
        deep: "#172A77",
        night: "#151F37",
        stock: "#EEE4D4",
        "on-deep": "#CCD8FF",
        ivory: color("ivory"),
        ink: color("ink"),
        slate: { DEFAULT: color("slate") },
        surface: color("surface"),
        "neutral-container": color("neutral-container"),
        line: color("line"),
        outline: color("outline"),
        success: { DEFAULT: color("success"), container: color("success-container") },
        warning: { DEFAULT: color("warning"), container: color("warning-container") },
        danger: { DEFAULT: color("danger"), container: color("danger-container") },
      },
      fontFamily: {
        sans: ["Outfit", "system-ui", "sans-serif"],
        brush: ["'Caveat Brush'", "cursive"],
      },
      borderRadius: { xl: "9px", "2xl": "14px" },
    },
  },
  plugins: [],
} satisfies Config;
