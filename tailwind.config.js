/** @type {import('tailwindcss').Config} */
import colors from "tailwindcss/colors";

/*
 * Every colour the pages use is declared once as a CSS variable in index.css and
 * flipped by [data-theme]. Mapping the palette through those variables means the
 * existing markup re-tints with the theme instead of hard-coding a colour.
 */
const v = (name) => `rgb(var(--c-${name}) / <alpha-value>)`;

/* Steps 200/300 are the foreground steps — dark on light, pale on dark. Steps
   400/500 are fills, dots, borders and tints in both themes. Signal and cyanx
   are one ramp, as are ember/amber and jade/emerald. */
const accentRamp = (name) => ({
  200: v(`${name}-200`),
  300: v(`${name}-300`),
  400: v(`${name}-400`),
  500: v(`${name}-500`),
  600: v(`${name}-600`),
});

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        /* text-white / border-white/10 / bg-white/[0.03] all become theme ink */
        white: v("ink"),
        slate: {
          100: v("slate-100"),
          200: v("slate-200"),
          300: v("slate-300"),
          400: v("slate-400"),
          500: v("slate-500"),
          600: v("slate-600"),
          700: v("slate-700"),
        },
        /* Window / app surfaces */
        night: {
          950: v("night-950"),
          900: v("night-900"),
          850: v("night-850"),
        },
        ink: {
          950: v("ink-950"),
          900: v("ink-900"),
          800: v("ink-800"),
        },
        /* Primary — instrument cyan */
        signal: { ...accentRamp("signal"), 700: v("signal-700") },
        cyanx: { ...accentRamp("signal"), 700: v("signal-700") },
        /* Secondary — taxiway / apron amber */
        ember: accentRamp("ember"),
        amber: {
          ...colors.amber,
          200: v("ember-200"),
          300: v("ember-300"),
          400: v("ember-400"),
          500: v("ember-500"),
          600: v("ember-600"),
        },
        /* Operational green */
        jade: accentRamp("jade"),
        emerald: {
          ...colors.emerald,
          200: v("jade-200"),
          300: v("jade-300"),
          400: v("jade-400"),
          500: v("jade-500"),
          600: v("jade-600"),
        },
        /* Disruption red */
        flame: accentRamp("flame"),
        rose: {
          ...colors.rose,
          200: v("rose-200"),
          300: v("rose-300"),
          400: v("rose-400"),
          500: v("rose-500"),
          600: v("rose-600"),
        },
        sky: {
          ...colors.sky,
          200: v("sky-200"),
          300: v("sky-300"),
          400: v("sky-400"),
          500: v("sky-500"),
          600: v("sky-600"),
        },
        indigo: {
          ...colors.indigo,
          200: v("indigo-200"),
          300: v("indigo-300"),
          400: v("indigo-400"),
          500: v("indigo-500"),
          600: v("indigo-600"),
        },
        /* Warm earth tones */
        tan: {
          300: "#f5d0a9",
          400: "#d4a853",
          500: "#a67c27",
        },
        /* Reserved for the AI surface only */
        ai: accentRamp("ai"),
      },
      fontFamily: {
        display: ["Urbanist", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
        sans: ["Urbanist", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      borderRadius: {
        sm: "6px",
        DEFAULT: "8px",
        md: "10px",
        lg: "12px",
        xl: "16px",
        "2xl": "20px",
        "3xl": "24px",
      },
      boxShadow: {
        panel: "var(--shadow)",
        lift: "var(--shadow-lg)",
        glow: "0 0 26px -8px rgb(var(--c-signal-400) / 0.45)",
        ember: "0 0 26px -10px rgb(var(--c-ember-400) / 0.4)",
      },
      transitionTimingFunction: {
        smooth: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
    },
  },
  plugins: [],
};
