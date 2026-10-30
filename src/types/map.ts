export interface LayerState {
  buildings: boolean;
  landmarks: boolean;
  metro: boolean;
  flyovers: boolean;
  roads: boolean;
  parks: boolean;
  trees: boolean;
  lakes: boolean;
  drains: boolean;
  wards: boolean;
  terrain: boolean;
}

export type BaseMapStyle = "google-streets" | "google-hybrid" | "osm" | "aerial" | "dark";
export type Mesh3DSource = "osm" | "google";
export type DigitalTwinStyle =
  | "architectural"
  | "urban-clay"
  | "geolibre-typology"
  | "height-coded"
  | "cyber-dark";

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
  category: "Landmark" | "Lake" | "Tech Hub" | "Transit" | "Heritage" | "Flyover";
  lat: number;
  lon: number;
  height: number;
  pitch: number;
  heading: number;
  description: string;
}

export interface InspectorData {
  title: string;
  category: string;
  height?: number;
  floors?: number;
  elevation?: number;
  lon: number;
  lat: number;
  details?: Record<string, string>;
}

export interface SelectedBuildingData {
  id?: string;
  name: string;
  typology: string;
  heightM: number;
  heightFt: number;
  floors: number;
  footprintSqM: number;
  footprintSqFt: number;
  gfaSqM: number;
  gfaSqFt: number;
  elevationM: number;
  lat: number;
  lon: number;
  zoning?: string;
  roadAccessWidthM?: number;
  permissibleHeightM?: number;
  details?: Record<string, string>;
}

