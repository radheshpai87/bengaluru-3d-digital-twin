export type Theme = "light" | "dark";
export const SCENE = {
  light: { bg: 0xe9eeea, night: 0x2b3944, land: "#d3d8c9", cut: 0xb3baa8, road: 0xa9aeac, major: 0x969d9c, path: 0xd3cfc2, rail: 0x8b8680, mark: 0xf4f4ee, building: [0xfbf8f2, 0xf4eee2, 0xefece4, 0xf6e9da, 0xeaeeeb, 0xf5ead0, 0xe3ebe4, 0xf2dfd4], roof: 0xd9d6cc, water: 0x6fa9b8, deck: 0xd2d5d2, tar: 0x7d8585, bed: 0x9c948a, steel: 0x6a6763, crown: [0x6f9a52, 0x82a858, 0x5d8c50, 0x93ad5c, 0x749f4a], trunk: 0x6b5844, line: 0x16241e, plate: 0xffffff },
  dark: { bg: 0x131f1b, night: 0x121c24, land: "#66786d", cut: 0x46574f, road: 0x87958f, major: 0x98a69f, path: 0x77867f, rail: 0x938c82, mark: 0xdde6e0, building: [0xc9d5cd, 0xbccac3, 0xd2dbd3, 0xd8d5c5, 0xb3c3bc, 0xdacfb9], roof: 0x5c6d66, water: 0x3f9ab5, deck: 0xb7c3bd, tar: 0x6d7a75, bed: 0x857f77, steel: 0xb9b6b0, crown: [0x62a268, 0x73b170, 0x558f5d, 0x83b56b, 0x67a862], trunk: 0x5c4c3b, line: 0xdfe9e2, plate: 0x2a3b34 },
} as const;
export const GREEN: Record<Theme, Record<string, string>> = {
  light: { park: "#b9d3a2", sport: "#c6d9a8", grass: "#c8d8ae", farm: "#dcdfb8", cemetery: "#c3d0b4", campus: "#e3dfcb", medical: "#ecdcd8", military: "#d8d6c6", industrial: "#dedcd8", wood: "#9cc08c", scrub: "#cbd6ab", wetland: "#a9ccb8", apron: "#cfd2d0" },
  dark: { park: "#2f5c3e", sport: "#366241", grass: "#32573d", farm: "#3d5237", cemetery: "#314b3c", campus: "#3a443a", medical: "#463c3b", military: "#3a4237", industrial: "#35403c", wood: "#275338", scrub: "#375039", wetland: "#2a584b", apron: "#3a4743" },
};
/** The lit 3D scene needs lighter greens than the flat map to land on the same tone. */
export const GREEN_LIT: Record<Theme, Record<string, string>> = { light: GREEN.light, dark: { park: "#679d70", sport: "#72a275", grass: "#6d9971", farm: "#83996c", cemetery: "#698b74", campus: "#7a8778", medical: "#8c7d79", military: "#778372", industrial: "#727e78", wood: "#56926a", scrub: "#74946f", wetland: "#5d9887", apron: "#7a8983" } };
export const USE: Record<string, { label: string; color: string }> = {
  residential: { label: "Homes", color: "#f2a600" }, commercial: { label: "Shops and offices", color: "#f47230" }, industrial: { label: "Industry", color: "#6a4ce2" }, education: { label: "Education", color: "#257de0" },
  health: { label: "Health", color: "#ec4647" }, civic: { label: "Government and services", color: "#00b894" }, religious: { label: "Worship", color: "#ee7fac" }, transport: { label: "Transport", color: "#008a17" }, unknown: { label: "Not recorded", color: "#b9beb8" },
};
export const HEIGHT_RAMP = ["#dfe9d8", "#a8cfa4", "#5fae93", "#2f8196", "#33538c", "#4b2a78"];
export const HEIGHT_STOPS = [3, 9, 18, 30, 50, 90];
export const SOURCE_COLORS = ["#2a9d8f", "#3f8fd2", "#e8b04b", "#b9beb8"];
export const FLAG_COLORS = { lake: "#1565c0", overDrain: "#d81b60", drainBuffer: "#fb8c00", lostLake: "#7e57c2", none: "#c9cdc7" };
export type ColorMode = "plain" | "height" | "use" | "source" | "flags";
