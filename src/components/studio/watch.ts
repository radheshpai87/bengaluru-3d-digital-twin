import { useStudio } from "@/lib/store";
import { took, track, used } from "@/lib/track";

/** Counts which tools are used by watching the studio change, so no tool has to know it is counted. */
export function watch() {
  let began = 0, timer: ReturnType<typeof setTimeout> | undefined;
  // Ten seconds after a site opens, see how smoothly it draws while something moves.
  const smooth = () => { let n = 0; const t0 = performance.now(), f = () => { n++; const t = performance.now() - t0; if (document.visibilityState !== "visible") return; if (t < 2000) requestAnimationFrame(f); else track("fps", n / (t / 1000) >= 45 ? "smooth" : n / (t / 1000) >= 24 ? "fair" : "slow"); }; requestAnimationFrame(f); };
  const off = useStudio.subscribe((s, p) => {
    if (s.loading && !p.loading) began = performance.now();
    if (s.site && s.site !== p.site) { used("site"); if (began) took("site", performance.now() - began); clearTimeout(timer); timer = setTimeout(smooth, 10_000); }
    if (s.exploded && !p.exploded) used("explode"); if (s.plate && !p.plate) used("plate"); if (s.walking && !p.walking) used("walk"); if (s.traffic.on && !p.traffic.on) used("traffic"); if (s.design && !p.design) used("plot"); if (s.copilot && !p.copilot) used("copilot");
    if (s.tab !== p.tab && (s.tab === "sun" || s.tab === "water")) used(s.tab);
  });
  return () => { off(); clearTimeout(timer); };
}
