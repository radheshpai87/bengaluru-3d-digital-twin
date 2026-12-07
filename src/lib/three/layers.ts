/** Kept apart from SiteScene so the rest of the app can name layers without loading three.js. Bottom to top when exploded. */
export const LAYERS = ["land", "green", "water", "roads", "transit", "buildings", "trees"] as const;
export type LayerKey = (typeof LAYERS)[number];
export const LAYER_LABEL: Record<LayerKey, string> = { land: "Ground", green: "Parks and land use", water: "Lakes and drains", roads: "Roads", transit: "Metro and flyovers", buildings: "Buildings", trees: "Trees" };
