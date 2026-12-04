import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ek: {
          bg: "#0C0918",
          surface: "#17132A",
          "surface-2": "#1F1936",
          line: "rgb(255 255 255 / 0.12)",
          "line-strong": "rgb(255 255 255 / 0.22)",
          text: "#F4F1FB",
          muted: "#B7AED0",
          dim: "#8E85AA",
          violet: "#8B6CF0",
          "violet-light": "#C4B0FF",
          lime: "#D7F15B",
          red: "#FF8F8F",
          amber: "#F2C27B",
        },
        elektra: {
          black: "#000000",
          bg: "#09090B",
          surface: "#111115",
          "surface-elevated": "#18181E",
          purple: "#6D28D9",
          "purple-deep": "#4C1D95",
          "purple-bright": "#7C3AED",
          "purple-glow": "#8B5CF6",
          border: "#22222A",
          "border-strong": "#32323E",
          text: "#FAFAFA",
          muted: "#9CA3AF",
        },
        status: {
          green: "#10B981",
          amber: "#F59E0B",
          red: "#EF4444",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "Inter", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "Sora", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
