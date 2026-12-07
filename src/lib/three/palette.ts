export type Theme = "light" | "dark";
export const SCENE = {
  light: { bg: 0xe9eeea, land: "#e4e7df", cut: 0xc9cdc1, road: 0xb4b9b6, major: 0xa5abaa, path: 0xd3cfc2, rail: 0x8b8680, mark: 0xf4f4ee, building: [0xf6f3ec, 0xece7dc, 0xe3e1da, 0xf1e6da, 0xdfe3e1], roof: 0xd9d6cc, water: 0x6fa9b8, deck: 0xc6cac8, crown: [0x4f7f45, 0x5f8f4b, 0x3f7042, 0x76984f, 0x56853a], trunk: 0x6b5844, line: 0x16241e, plate: 0xffffff },
  dark: { bg: 0x0c1512, land: "#1b2723", cut: 0x111a17, road: 0x35433e, major: 0x43524c, path: 0x2c3833, rail: 0x57524c, mark: 0x8d9a92, building: [0x64756e, 0x596a64, 0x6e7d75, 0x75786f, 0x52635e], roof: 0x3f4f49, water: 0x1f5566, deck: 0x5d6b66, crown: [0x2f6b41, 0x3c7a48, 0x285a3a, 0x4a804a, 0x35703a], trunk: 0x43382c, line: 0xdfe9e2, plate: 0x22312b },
} as const;
export const GREEN: Record<Theme, Record<string, string>> = {
  light: { park: "#b9d3a2", sport: "#c6d9a8", grass: "#c8d8ae", farm: "#dcdfb8", cemetery: "#c3d0b4", campus: "#e3dfcb", medical: "#ecdcd8", military: "#d8d6c6", industrial: "#dedcd8", wood: "#9cc08c", scrub: "#cbd6ab", wetland: "#a9ccb8", apron: "#cfd2d0" },
  dark: { park: "#23452f", sport: "#294a31", grass: "#26422f", farm: "#2f3f2a", cemetery: "#25382d", campus: "#2c332c", medical: "#362e2d", military: "#2c322a", industrial: "#28302e", wood: "#1c3d2a", scrub: "#2a3d2b", wetland: "#1f4238", apron: "#2c3633" },
};
export const USE: Record<string, { label: string; color: string }> = {
  residential: { label: "Homes", color: "#f2a600" }, commercial: { label: "Shops and offices", color: "#f47230" }, industrial: { label: "Industry", color: "#6a4ce2" }, education: { label: "Education", color: "#257de0" },
  health: { label: "Health", color: "#ec4647" }, civic: { label: "Government and services", color: "#00b894" }, religious: { label: "Worship", color: "#ee7fac" }, transport: { label: "Transport", color: "#008a17" }, unknown: { label: "Not recorded", color: "#b9beb8" },
};
export const HEIGHT_RAMP = ["#dfe9d8", "#a8cfa4", "#5fae93", "#2f8196", "#33538c", "#4b2a78"];
export const HEIGHT_STOPS = [3, 9, 18, 30, 50, 90];
export const SOURCE_COLORS = ["#2a9d8f", "#3f8fd2", "#e8b04b", "#b9beb8"];
export const FLAG_COLORS = { lake: "#1565c0", overDrain: "#d81b60", drainBuffer: "#fb8c00", lostLake: "#7e57c2", none: "#c9cdc7" };
export type ColorMode = "plain" | "height" | "use" | "source" | "flags";
