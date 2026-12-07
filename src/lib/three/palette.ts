export type Theme = "light" | "dark";
export const SCENE = {
  light: { bg: 0xe9eeea, land: "#d3d8c9", cut: 0xb3baa8, road: 0xa9aeac, major: 0x969d9c, path: 0xd3cfc2, rail: 0x8b8680, mark: 0xf4f4ee, building: [0xfbf8f2, 0xf4eee2, 0xefece4, 0xf6e9da, 0xeaeeeb, 0xf5ead0, 0xe3ebe4, 0xf2dfd4], roof: 0xd9d6cc, water: 0x6fa9b8, deck: 0xd2d5d2, crown: [0x6f9a52, 0x82a858, 0x5d8c50, 0x93ad5c, 0x749f4a], trunk: 0x6b5844, line: 0x16241e, plate: 0xffffff },
  dark: { bg: 0x0c1512, land: "#46554d", cut: 0x2b3832, road: 0x6a7872, major: 0x7b8983, path: 0x5b6963, rail: 0x7d776f, mark: 0xc3cec7, building: [0xa9b8b0, 0x9caca5, 0xb4c0b7, 0xbab9ab, 0x94a69f], roof: 0x3f4f49, water: 0x2f7d95, deck: 0x9aa8a2, crown: [0x4c8a54, 0x5b9a5c, 0x42794c, 0x6a9c58, 0x50904d], trunk: 0x43382c, line: 0xdfe9e2, plate: 0x22312b },
} as const;
export const GREEN: Record<Theme, Record<string, string>> = {
  light: { park: "#b9d3a2", sport: "#c6d9a8", grass: "#c8d8ae", farm: "#dcdfb8", cemetery: "#c3d0b4", campus: "#e3dfcb", medical: "#ecdcd8", military: "#d8d6c6", industrial: "#dedcd8", wood: "#9cc08c", scrub: "#cbd6ab", wetland: "#a9ccb8", apron: "#cfd2d0" },
  dark: { park: "#23452f", sport: "#294a31", grass: "#26422f", farm: "#2f3f2a", cemetery: "#25382d", campus: "#2c332c", medical: "#362e2d", military: "#2c322a", industrial: "#28302e", wood: "#1c3d2a", scrub: "#2a3d2b", wetland: "#1f4238", apron: "#2c3633" },
};
/** The lit 3D scene needs lighter greens than the flat map to land on the same tone. */
export const GREEN_LIT: Record<Theme, Record<string, string>> = { light: GREEN.light, dark: { park: "#4c7d55", sport: "#56825a", grass: "#527a56", farm: "#647a52", cemetery: "#4e6d58", campus: "#5b675a", medical: "#6b5f5c", military: "#5a6455", industrial: "#55605b", wood: "#3f7350", scrub: "#577654", wetland: "#45796a", apron: "#5c6a65" } };
export const USE: Record<string, { label: string; color: string }> = {
  residential: { label: "Homes", color: "#f2a600" }, commercial: { label: "Shops and offices", color: "#f47230" }, industrial: { label: "Industry", color: "#6a4ce2" }, education: { label: "Education", color: "#257de0" },
  health: { label: "Health", color: "#ec4647" }, civic: { label: "Government and services", color: "#00b894" }, religious: { label: "Worship", color: "#ee7fac" }, transport: { label: "Transport", color: "#008a17" }, unknown: { label: "Not recorded", color: "#b9beb8" },
};
export const HEIGHT_RAMP = ["#dfe9d8", "#a8cfa4", "#5fae93", "#2f8196", "#33538c", "#4b2a78"];
export const HEIGHT_STOPS = [3, 9, 18, 30, 50, 90];
export const SOURCE_COLORS = ["#2a9d8f", "#3f8fd2", "#e8b04b", "#b9beb8"];
export const FLAG_COLORS = { lake: "#1565c0", overDrain: "#d81b60", drainBuffer: "#fb8c00", lostLake: "#7e57c2", none: "#c9cdc7" };
export type ColorMode = "plain" | "height" | "use" | "source" | "flags";
