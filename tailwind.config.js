/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["'Geist'", "Inter", "ui-sans-serif", "system-ui", "-apple-system", "sans-serif"],
        mono: ["'Geist Mono'", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      colors: {
        theme: {
          bg: "var(--theme-bg)",
          "bg-alt": "var(--theme-bg-alt)",
          text: "var(--theme-text)",
          "text-muted": "var(--theme-text-muted)",
          "text-dim": "var(--theme-text-dim)",
          accent: "var(--theme-accent)",
          "accent-muted": "var(--theme-accent-muted)",
          border: "var(--theme-border)",
          "border-subtle": "var(--theme-border-subtle)",
          surface: "var(--theme-surface)",
          "surface-hover": "var(--theme-surface-hover)",
          "hud-bg": "var(--theme-hud-bg)",
          "hud-border": "var(--theme-hud-border)",
        },
      },
    },
  },
  plugins: [],
};
