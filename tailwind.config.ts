import type { Config } from "tailwindcss";

const v = (n: string) => `rgb(var(--${n}) / <alpha-value>)`;
export default {
  content: ["./src/**/*.{ts,tsx}"],
  darkMode: ["selector", '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: { bg: v("bg"), panel: v("panel"), ink: v("ink"), muted: v("muted"), line: v("line"), accent: v("accent"), "on-accent": v("on-accent"), leaf: v("leaf"), warn: v("warn"), bad: v("bad"), sky: v("sky") },
      fontFamily: { display: ['"Bricolage Grotesque Variable"', "sans-serif"], sans: ['"Instrument Sans Variable"', "sans-serif"], mono: ['"JetBrains Mono Variable"', "monospace"] },
      borderRadius: { sheet: "10px" },
      boxShadow: { sheet: "0 1px 0 rgb(var(--ink) / .04), 0 18px 40px -24px rgb(var(--shade) / .45)" },
    },
  },
} satisfies Config;
