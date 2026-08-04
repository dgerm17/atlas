import type { Config } from "tailwindcss";

export default {
  content: [
    "./index.html",
    "./src/**/*.{ts,tsx}",
    // Single `*` for the package name, not `**` — a globstar here also walks
    // each package's node_modules and Tailwind warns about the scan cost.
    "../../packages/*/src/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Near-black with a slight blue cast so the accent sits in the same
        // family as the surfaces rather than on top of a neutral grey.
        "atlas-base": "#0B0E13",
        "atlas-panel": "#141922",
        "atlas-elev": "#1B212C",
        "atlas-line": "#242C3A",
        "atlas-text": "#D9DFE8",
        "atlas-dim": "#8994A5",
        "atlas-blue": "#2F6FED",
        "atlas-blue-bright": "#5B9BFF",
        "atlas-blue-deep": "#123A8A",
      },
    },
  },
} satisfies Config;
