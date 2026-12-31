/**
 * AEGIS neo-brutalist design tokens.
 *
 * The system is deliberately small and literal: a handful of saturated inks on
 * paper, hard offset shadows instead of soft elevation, square-ish corners, and
 * one border width that everything shares. Components compose these tokens —
 * they never invent their own colours or shadow offsets.
 */
/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Surfaces. "paper" is the page, "panel" is a raised block on it.
        ink: {
          DEFAULT: "#0b0b0d", // borders, shadows, body text on light surfaces
          soft: "#2a2a30",    // secondary text on light surfaces
          mute: "#5c5c66",    // tertiary text / placeholders
        },
        paper: {
          DEFAULT: "#f4f1e8", // warm off-white page background
          raised: "#ffffff",  // cards and panels
          sunk: "#e7e2d4",    // inset wells, table stripes
        },
        // Accents. Each has a readable on-colour documented in the UI layer.
        brand: "#2b4cff",   // primary action, links, focus
        signal: {
          red: "#ff4d2e",    // emergencies, destructive
          green: "#19c37d",  // available, success, go
          amber: "#ffb300",  // warnings, simulated, preparing
          cyan: "#19d3e3",   // telemetry, GPS
          violet: "#8b5cf6", // secondary categorical
        },
        // Dark surfaces, used for the command dashboard chrome and the map well.
        night: {
          DEFAULT: "#15151a",
          raised: "#1f1f27",
          sunk: "#0b0b0d",
        },

        /**
         * Transitional aliases from the previous dark theme.
         *
         * These exist only so that pages which have not yet been migrated to
         * the neo-brutalist primitives keep rendering legibly between redesign
         * commits. They are mapped onto the new palette rather than the old
         * navy one, and are deleted once no source file references them.
         */
        navy: {
          900: "#15151a",
          800: "#1f1f27",
          700: "#2a2a30",
          600: "#3a3a44",
        },
        aegis: {
          blue: "#2b4cff",
          cyan: "#19d3e3",
          red: "#ff4d2e",
          green: "#19c37d",
          amber: "#ffb300",
        },
      },
      borderWidth: {
        3: "3px",
        5: "5px",
      },
      borderRadius: {
        // Neo-brutalism is sharp; these are the only radii in the system.
        none: "0px",
        sm: "2px",
        DEFAULT: "4px",
        lg: "6px",
      },
      boxShadow: {
        // Hard offset shadows only. No blur, no spread, no colour alpha.
        "brut-xs": "2px 2px 0 0 #0b0b0d",
        "brut-sm": "3px 3px 0 0 #0b0b0d",
        brut: "5px 5px 0 0 #0b0b0d",
        "brut-lg": "8px 8px 0 0 #0b0b0d",
        "brut-xl": "12px 12px 0 0 #0b0b0d",
        // Inverted, for elements sitting on dark chrome.
        "brut-light": "5px 5px 0 0 #f4f1e8",
        "brut-sm-light": "3px 3px 0 0 #f4f1e8",
        // Pressed state: shadow collapses to nothing (paired with a translate).
        none: "0 0 0 0 transparent",
      },
      fontFamily: {
        sans: ["Archivo", "Inter", "system-ui", "sans-serif"],
        display: ["Archivo", "Inter", "system-ui", "sans-serif"],
        mono: ["'JetBrains Mono'", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      fontSize: {
        // Display sizes for oversized headings, tight and heavy by default.
        "display-sm": ["2rem", { lineHeight: "1", letterSpacing: "-0.02em", fontWeight: "800" }],
        display: ["2.75rem", { lineHeight: "0.95", letterSpacing: "-0.03em", fontWeight: "900" }],
        "display-lg": ["4rem", { lineHeight: "0.9", letterSpacing: "-0.035em", fontWeight: "900" }],
      },
      letterSpacing: {
        label: "0.08em", // uppercase micro-labels
      },
      transitionDuration: {
        // Restrained: fast enough to feel mechanical, not springy.
        DEFAULT: "120ms",
      },
      keyframes: {
        "pulse-ring": {
          "0%": { transform: "scale(0.7)", opacity: "0.9" },
          "100%": { transform: "scale(2.2)", opacity: "0" },
        },
        blink: {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.3" },
        },
        "marquee-dash": {
          to: { backgroundPositionX: "-32px" },
        },
      },
      animation: {
        "pulse-ring": "pulse-ring 1.5s cubic-bezier(0.2,0.6,0.3,1) infinite",
        blink: "blink 1s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
