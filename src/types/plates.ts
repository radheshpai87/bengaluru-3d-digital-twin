export type PlateCategory = "environmental" | "urban" | "microclimate" | "mobility";

export interface PlateItem {
  id: string;
  index: number;
  name: string;
  category: PlateCategory;
  pcCollection?: string;
  pcTitle?: string;
  sourceType: "Planetary Computer" | "OSM 3D" | "Microclimate Model" | "Mobility Matrix";
  unit?: string;
  value?: string | number;
  color: string;
  visible: boolean;
  elevationM: number;
  description: string;
  previewUrl?: string;
}

export interface PlanetaryComputerItemResponse {
  collection: string;
  id: string;
  title: string;
  previewUrl?: string;
  tilejsonUrl?: string;
  assets: string[];
  properties?: Record<string, any>;
  extractedValue?: string | number;
}
