/**
 * Planning rules used by the placement check. Every number carries its source.
 * Where two versions of a rule are in dispute, the stricter one produces a warning and the looser one a block.
 * This is screening for early design. It is not a sanction, a title check or legal advice.
 */
export const SOURCES = {
  lakeAct: { title: "Karnataka Tank Conservation and Development Authority Act, 2014, section 12(3): 30 m", url: "https://prsindia.org/files/bills_acts/acts_states/karnataka/2014/2014KR32.pdf" },
  lakeBill: { title: "KTCDA (Amendment) Bill, 2025 (LA Bill 33 of 2025), table in clause 2(ii). Press reports say it was later notified; confirm the gazette.", url: "https://prsindia.org/files/bills_acts/bills_states/karnataka/2025/Bill33of2025KA.pdf" },
  drains: { title: "Urban Development Department revision of stormwater drain buffers, 2025, as reported by Mongabay India. The gazette text was not available to check.", url: "https://india.mongabay.com/2025/12/environmentalists-concerned-over-size-based-buffer-zones-for-water-bodies/" },
  setbacks: { title: "RMP 2015 Zonal Regulations (Amendment), UDD/235/MNJ 2025(E), 5 January 2026, Table 8, as summarised by Cyril Amarchand Mangaldas", url: "https://corporate.cyrilamarchandblogs.com/2026/02/amendment-to-zonal-regulations-under-revised-master-plan-2015-streamlining-setback-requirements-and-parking-provisions-in-bengaluru/" },
} as const;

const ACRE = 4046.8564224;
export const LAKE_BUFFER_2014 = 30;
/** Area-based lake buffer from the 2025 amendment table, in metres. */
export function lakeBuffer2025(areaM2: number) {
  const a = areaM2 / ACRE;
  return a <= 0.05 ? 0 : a <= 1 ? 3 : a <= 10 ? 6 : a <= 25 ? 12 : a <= 100 ? 24 : 30;
}
export const DRAIN_BUFFER = { primary: { now: 15, before: 30 }, secondary: { now: 10, before: 15 } } as const;
export const METRO_CLEAR = 10; // not a legal figure: design caution, prompts a check with BMRCL

export interface Setbacks { front: number; rear: number; left: number; right: number; note: string }
/** Table 8 as amended January 2026. `width` runs along the road, `depth` away from it. */
export function setbacks(plotArea: number, width: number, depth: number): Setbacks {
  if (plotArea <= 60) return { front: 0.75, rear: 0, left: 0.6, right: 0, note: "Plots up to 60 m²: one side only" };
  if (plotArea <= 150) return { front: 0.9, rear: 0.7, left: 0.7, right: 0, note: "Plots above 60 up to 150 m²: one side only" };
  if (plotArea <= 250) return { front: 1, rear: 0.8, left: 0.8, right: 0.8, note: "Plots above 150 up to 250 m²" };
  if (plotArea <= 4000) return { front: 0.12 * depth, rear: 0.08 * depth, left: 0.08 * width, right: 0.08 * width, note: "Plots above 250 up to 4,000 m²: 12% and 8% of depth, 8% of width" };
  return { front: 5, rear: 5, left: 5, right: 5, note: "Plots above 4,000 m²: at least 5 m all round" };
}
/** Height of an open parking floor under the building. A common figure, not a rule: it can be changed by the architect. */
export const STILT = 3;
export const DRIVE_MIN = 3; // same amendment: driveway for conventional parking
/** The tightest height limit in the same amendment, given the height with and without the stilt floor. Null when it gives none for this case. */
export function heightLimit(plotArea: number, roadWidth: number, stilt = 0): { m: number; why: string; counts: boolean } | null {
  const c = [];
  if (plotArea <= 250) c.push({ m: 12, why: "Plots up to 250 m²: 12 m, not counting a stilt floor", counts: false });
  if (roadWidth < 9) c.push({ m: 15, why: "Roads under 9 m wide: 15 m including a stilt floor", counts: true });
  return c.sort((a, b) => a.m - (a.counts ? stilt : 0) - (b.m - (b.counts ? stilt : 0)))[0] ?? null;
}
