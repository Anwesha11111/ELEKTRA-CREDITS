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
        sans: ["Inter", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
        display: ["Space Grotesk", "Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
