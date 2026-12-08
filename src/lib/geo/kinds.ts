import type { Shape } from "./shapes";

/** What a building is for. Each kind brings a sensible start: size, shape, parking. Everything can be changed afterwards. */
export const GROUPS = { homes: "Homes", business: "Business", public: "Public" } as const;
export type Group = keyof typeof GROUPS;
interface Preset { shape: Shape; floors: number; floorHeight: number; size: number; wing: number; across: number; deep: number; gap: number; stilt: boolean; basements: number; finish: "plaster" | "brick" | "glass" | "stone"; wallHeight: number; gateWidth: number; far: number }
export interface Kind { label: string; group: Group; hint: string; /** A plot it fits well on, in feet. */ plot: [number, number]; /** How its walls are drawn: windows all the way, shops at street level, a shed, or open parking decks. */ look: 0 | 1 | 2 | 3; set: Preset; /** What its floor area is counted in, and how much of it one takes. `homes` uses the home size the person chose. */ unit: "homes" | "rooms" | "beds" | null }
const P = (p: Partial<Preset> & Pick<Preset, "shape" | "floors">): Preset => ({ floorHeight: 3.2, size: 1, wing: 0.32, across: 1, deep: 1, gap: 6, stilt: false, basements: 0, finish: "plaster", wallHeight: 1.5, gateWidth: 6, far: 2.5, ...p });
export const KINDS = {
  house: { label: "House", group: "homes", hint: "One family", plot: [30, 40], look: 0, unit: null, set: P({ shape: "block", floors: 2, gateWidth: 3.5, far: 1.75 }) },
  flats: { label: "Flats", group: "homes", hint: "A small block, parking below", plot: [50, 80], look: 0, unit: "homes", set: P({ size: 0.91, shape: "block", floors: 4, stilt: true, gateWidth: 4, far: 2.25 }) },
  apartment: { label: "Apartment tower", group: "homes", hint: "One tall block", plot: [120, 160], look: 0, unit: "homes", set: P({ shape: "h", floors: 12, size: 0.68, wing: 0.36, basements: 2, far: 3 }) },
  complex: { label: "Apartment complex", group: "homes", hint: "Several towers and a garden", plot: [300, 350], look: 0, unit: "homes", set: P({ shape: "block", floors: 10, across: 2, deep: 2, gap: 24, size: 0.76, basements: 1, gateWidth: 8 }) },
  villas: { label: "Villa colony", group: "homes", hint: "Rows of houses on a private street", plot: [300, 350], look: 0, unit: "homes", set: P({ shape: "block", floors: 2, across: 6, deep: 5, gap: 7, finish: "plaster", gateWidth: 6, far: 1.75 }) },
  mixed: { label: "Shops and homes", group: "homes", hint: "Shops at street level, flats above", plot: [70, 130], look: 1, unit: "homes", set: P({ size: 0.86, shape: "block", floors: 5, basements: 1, wallHeight: 0, gateWidth: 4 }) },
  shops: { label: "Shops", group: "business", hint: "A row facing the street", plot: [60, 40], look: 1, unit: null, set: P({ shape: "block", floors: 2, floorHeight: 3.6, wallHeight: 0, far: 1.75 }) },
  mall: { label: "Shopping complex", group: "business", hint: "Big floors, parking underground", plot: [250, 250], look: 1, unit: null, set: P({ size: 0.92, shape: "court", floors: 4, floorHeight: 4.5, wing: 0.38, basements: 3, finish: "glass", wallHeight: 0, gateWidth: 8 }) },
  office: { label: "Office", group: "business", hint: "One glass block", plot: [120, 140], look: 0, unit: null, set: P({ shape: "block", floors: 7, floorHeight: 3.9, size: 0.72, basements: 3, finish: "glass", wallHeight: 0.9 }) },
  techpark: { label: "Tech park", group: "business", hint: "Office blocks on a campus", plot: [400, 400], look: 0, unit: null, set: P({ shape: "block", floors: 8, floorHeight: 4, across: 2, deep: 2, gap: 30, size: 0.9, basements: 3, finish: "glass", gateWidth: 9, far: 3 }) },
  hotel: { label: "Hotel", group: "business", hint: "Rooms on a wide base", plot: [120, 150], look: 1, unit: "rooms", set: P({ size: 0.9, shape: "podium", floors: 9, floorHeight: 3.4, basements: 2, finish: "stone", wallHeight: 0.9 }) },
  warehouse: { label: "Warehouse", group: "business", hint: "One high floor, lorry access", plot: [200, 300], look: 2, unit: null, set: P({ shape: "block", floors: 1, floorHeight: 6, size: 0.85, wallHeight: 2.1, gateWidth: 9, far: 1.5 }) },
  school: { label: "School", group: "public", hint: "Around a courtyard", plot: [250, 300], look: 0, unit: null, set: P({ shape: "u", floors: 3, floorHeight: 3.6, size: 0.8, wing: 0.22, finish: "brick", wallHeight: 1.8, far: 1.5 }) },
  hospital: { label: "Hospital", group: "public", hint: "Wings for light and air", plot: [200, 220], look: 0, unit: "beds", set: P({ shape: "h", floors: 6, floorHeight: 3.9, size: 0.85, wing: 0.34, basements: 1, gateWidth: 8 }) },
  carpark: { label: "Car park", group: "public", hint: "Open decks, one above another", plot: [120, 150], look: 3, unit: null, set: P({ size: 0.86, shape: "block", floors: 5, floorHeight: 3, wallHeight: 0.9, gateWidth: 7 }) },
} as const satisfies Record<string, Kind>;
export type KindId = keyof typeof KINDS;
export const kindOf = (k: KindId): Kind => KINDS[k];

/** Parts of a building that are not rooms: stairs, lifts, corridors, walls between homes. A common allowance. */
const SHARED = 0.18, ROOM = 45, BED = 80, VISITORS = 0.1, up = (v: number) => Math.ceil(v - 1e-6);
export const PARKING_RULE = { title: "BBMP Building Bye-laws 2003, bye-law 16 and Table 13, as tabulated by WAPARKING in October and November 2026. These are minimums. The master plan's own table can ask for more.", url: "https://waparking.com/parking-norms/bengaluru" };
export interface Needs { units: number; name: string; /** Car spaces the bye-laws ask for, or null where the table has no row. */ cars: number | null; lorries: number; how: string }
/** How many homes, rooms or beds the floor area holds, and the parking that goes with it. */
export function needs(kind: KindId, floorArea: number, ground: number, home: number, blocks = 1): Needs {
  if (kind === "villas") home = floorArea / blocks; // every block is one home
  const homes = (a: number) => Math.max(0, Math.floor((a * (1 - SHARED)) / home)), perHome = home <= 50 ? 0.5 : home <= 150 ? 1 : 1 + up((home - 150) / 100), flat = (n: number) => up(n * perHome * (1 + VISITORS)), said = `${perHome === 0.5 ? "1 for every 2 homes" : `${perHome} for each home`} of this size, and a tenth more for visitors`;
  switch (kind) {
    case "house": return { units: 1, name: "home", cars: null, lorries: 0, how: "The table has no row for a single house." };
    case "flats": case "apartment": case "complex": case "villas": { const n = kind === "villas" ? blocks : homes(floorArea); return { units: n, name: "homes", cars: flat(n), lorries: 0, how: said }; }
    case "mixed": { const n = homes(floorArea - ground); return { units: n, name: "homes", cars: flat(n) + up(ground / 50), lorries: 0, how: `${said}, and 1 for every 50 m² of shops` }; }
    case "shops": case "mall": return { units: 0, name: "", cars: up(floorArea / 50), lorries: 0, how: "1 for every 50 m² of floor" };
    case "office": case "techpark": return { units: 0, name: "", cars: up((floorArea / 50) * (1 + VISITORS)), lorries: 0, how: "1 for every 50 m² of office floor, and a tenth more for visitors" };
    case "hotel": { const n = Math.floor(floorArea / ROOM); return { units: n, name: "rooms", cars: up((n / 4) * (1 + VISITORS)), lorries: 0, how: "1 for every 4 rooms, and a tenth more for visitors" }; }
    case "hospital": { const n = Math.floor(floorArea / BED); return { units: n, name: "beds", cars: up((n / 4) * (1 + VISITORS)), lorries: 0, how: "1 for every 4 beds, and a tenth more for visitors" }; }
    case "school": return { units: 0, name: "", cars: up((floorArea / 200) * (1 + VISITORS)), lorries: 0, how: "1 for every 200 m² of floor, and a tenth more for visitors" };
    case "warehouse": return { units: 0, name: "", cars: up(floorArea / 150), lorries: up(floorArea / 500), how: "1 for every 150 m² of floor, and a lorry space for every 500 m²" };
    case "carpark": return { units: Math.floor(floorArea / 30), name: "cars it can hold, at 30 m² each", cars: null, lorries: 0, how: "It is parking itself." };
  }
}
