export interface LayerState {
  buildings: boolean;
  roads: boolean;
  lakes: boolean;
  drains: boolean;
  terrain: boolean;
}

export type BaseMapStyle = "osm" | "aerial" | "dark";
export type Mesh3DSource = "osm" | "google";
export type BuildingTextureMode = "satellite" | "pbr" | "clean";

export interface ImportedLayer {
  id: string;
  name: string;
  type: "geojson" | "kml";
  dataSource: any;
  visible: boolean;
  featureCount: number;
}

export interface BengaluruLocation {
  name: string;
  category: "Landmark" | "Lake" | "Tech Hub" | "Transit" | "Heritage";
  lat: number;
  lon: number;
  height: number;
  pitch: number;
  heading: number;
  description: string;
}
