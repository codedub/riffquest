import type { Config } from "tailwindcss";

/**
 * RiffQuest design tokens. See ARCHITECTURE.md → Design system.
 * Stage = deep navy surfaces, Amp = charcoal hardware, Volt = electric purple (primary),
 * Neon = green (correct / go), Blaze = orange (attention / try again).
 */
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        stage: { 950: "#060914", 900: "#0A1024", 800: "#0F1733", 700: "#172144", 600: "#22305C" },
        amp: { 900: "#121419", 800: "#191C24", 700: "#232733", 600: "#30364A" },
        volt: { DEFAULT: "#9D5CFF", light: "#C3A0FF", deep: "#6B2FE0" },
        neon: { DEFAULT: "#3DFF9A", dim: "#22C878" },
        blaze: { DEFAULT: "#FF8A2A", light: "#FFB36E" },
        bone: "#EEF0F7",
        steel: { DEFAULT: "#9AA3C2", dim: "#6A7394" },
      },
      fontFamily: {
        display: ['"Saira Variable"', "system-ui", "sans-serif"],
        sans: ['"Manrope Variable"', "system-ui", "sans-serif"],
      },
      boxShadow: {
        glow: "0 0 24px -4px rgba(157,92,255,0.65)",
        "glow-neon": "0 0 24px -4px rgba(61,255,154,0.6)",
        "glow-blaze": "0 0 24px -4px rgba(255,138,42,0.6)",
      },
      keyframes: {
        drift: {
          "0%,100%": { transform: "translate3d(0,0,0) scale(1)" },
          "50%": { transform: "translate3d(4%, -3%, 0) scale(1.08)" },
        },
        pulseRing: {
          "0%": { transform: "scale(0.85)", opacity: "0.9" },
          "100%": { transform: "scale(1.7)", opacity: "0" },
        },
        vibrate: {
          "0%,100%": { transform: "translateY(0)" },
          "25%": { transform: "translateY(-1px)" },
          "75%": { transform: "translateY(1px)" },
        },
      },
      animation: {
        drift: "drift 18s ease-in-out infinite",
        "drift-slow": "drift 26s ease-in-out infinite reverse",
        "pulse-ring": "pulseRing 1.1s ease-out infinite",
        vibrate: "vibrate 0.08s linear 6",
      },
    },
  },
  plugins: [],
};
export default config;
