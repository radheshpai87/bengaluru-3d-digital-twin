import { useEffect, useState } from "react";

export interface WardRisk { ward: string; no: string; corp: string; buildings: number; on_drain_buffer: number; over_drain: number; on_lost_lake: number; on_lake: number; waterlogging: number | null; high_share: number | null }
export interface RiskMeta { bounds: [number, number, number, number]; weights: Record<string, number>; check: { places: Record<string, number>; auc_vs_random: number }; totals: Omit<WardRisk, "ward" | "no" | "corp" | "waterlogging" | "high_share">; wards: WardRisk[] }
export interface Risk { meta: RiskMeta; w: number; h: number; px: Uint8ClampedArray }

let loading: Promise<Risk> | undefined;
export const loadRisk = () => (loading ??= (async () => {
  const [m, b] = await Promise.all([fetch("/tiles/water_risk.json").then((r) => { if (!r.ok) throw new Error("The waterlogging map is not available"); return r.json(); }), fetch("/tiles/water_risk.png").then((r) => r.blob())]);
  const img = await createImageBitmap(b, { colorSpaceConversion: "none" }), c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
  const x = c.getContext("2d", { willReadFrequently: true })!; x.drawImage(img, 0, 0);
  return { meta: m as RiskMeta, w: img.width, h: img.height, px: x.getImageData(0, 0, img.width, img.height).data };
})().catch((e) => { loading = undefined; throw e; }));
export function useRisk() { const [r, set] = useState<Risk | null>(null); useEffect(() => { let on = true; loadRisk().then((v) => on && set(v)).catch(() => {}); return () => { on = false; }; }, []); return r; }

/** SCS curve number runoff: the part of a day's rain (mm) that runs off mostly paved ground (CN 90). */
export const runoff = (mm: number) => { const S = 25400 / 90 - 254, I = 0.2 * S; return mm <= I ? 0 : (mm - I) ** 2 / (mm + 0.8 * S); };
/** 0-1 concern for a place with this susceptibility after this much rain. 100 mm in a day is an extreme Bengaluru storm. */
export const concern = (score: number, mm: number) => Math.min(1, score ** 1.6 * Math.min(1.25, runoff(mm) / runoff(100)));
export const CONCERN = [{ at: 0.2, label: "Low", color: [120, 190, 200] }, { at: 0.4, label: "Watch", color: [70, 140, 190] }, { at: 0.6, label: "High", color: [52, 78, 160] }, { at: 0.8, label: "Severe", color: [76, 26, 110] }] as const;

const mercY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
/** Susceptibility 0-1 at a point, or null outside the Greater Bengaluru area. */
export function riskAt(r: Risk, lon: number, lat: number) {
  const [w, s, e, n] = r.meta.bounds, x = Math.floor(((lon - w) / (e - w)) * r.w), y = Math.floor(((mercY(n) - mercY(lat)) / (mercY(n) - mercY(s))) * r.h);
  if (x < 0 || y < 0 || x >= r.w || y >= r.h) return null;
  const i = (y * r.w + x) * 4; return r.px[i] || r.px[i + 1] || r.px[i + 2] ? { score: r.px[i] / 255, encroachment: r.px[i + 1] / 255, sinkM: (r.px[i + 2] / 255) * 4 } : null;
}
export function paintRisk(r: Risk, kind: "risk" | "encroach", mm: number) {
  const c = document.createElement("canvas"); c.width = r.w; c.height = r.h; const x = c.getContext("2d")!, im = x.createImageData(r.w, r.h), d = im.data;
  const heat = [[255, 214, 120], [245, 130, 60], [214, 40, 90], [110, 10, 70]], lut = new Uint8ClampedArray(1024);
  for (let v = 0; v < 256; v++) {
    const t = v / 255;
    if (kind === "risk") { const q = concern(t, mm), b = CONCERN.findLast((k) => q >= k.at); if (b) lut.set([...b.color, 130 + q * 125], v * 4); }
    else if (t > 0.06) { const p = Math.min(2.999, t * 3), i = Math.floor(p), f = p - i; lut.set([0, 1, 2].map((k) => heat[i][k] + (heat[i + 1][k] - heat[i][k]) * f).concat(60 + Math.min(1, t * 2) * 195), v * 4); }
  }
  for (let i = 0; i < d.length; i += 4) { const v = r.px[i + (kind === "risk" ? 0 : 1)] * 4; d[i] = lut[v]; d[i + 1] = lut[v + 1]; d[i + 2] = lut[v + 2]; d[i + 3] = lut[v + 3]; }
  x.putImageData(im, 0, 0); return c.toDataURL();
}
