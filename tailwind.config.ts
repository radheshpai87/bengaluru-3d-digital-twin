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
      keyframes: { drift: { from: { transform: "scale(1)" }, to: { transform: "scale(1.07)" } }, caret: { "0%, 55%": { opacity: "1" }, "56%, 100%": { opacity: "0" } }, lift: { "0%, 70%, 100%": { transform: "translateY(0)" }, "35%": { transform: "translateY(-22%)" } } },
      animation: { drift: "drift 8s linear both", caret: "caret 1s linear infinite", lift: "lift 1.5s cubic-bezier(.45,0,.3,1) infinite" },
      boxShadow: { sheet: "0 1px 0 rgb(var(--ink) / .04), 0 18px 40px -24px rgb(var(--shade) / .45)" },
    },
  },
} satisfies Config;
