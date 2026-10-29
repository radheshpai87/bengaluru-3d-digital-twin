export interface BuildingConfig {
  plotWidthFt?: number;
  plotDepthFt?: number;
  customCorners?: [number, number][]; // [lon, lat][]
  customAreaSqFt?: number;
  roadWidthM: number;
  floors: number;
  buildingType: "residential" | "commercial" | "mixed";
}

export interface Setbacks {
  frontM: number;
  rearM: number;
  leftM: number;
  rightM: number;
}

export interface DueDiligenceCheck {
  title: string;
  authority: string;
  status: "pass" | "warning" | "violation" | "info";
  message: string;
  metric?: string;
  referenceDoc?: string;
}

export interface SiteEvaluationResult {
  lat: number;
  lon: number;
  elevationM: number;
  corners?: [number, number][];
  edgeLengthsFt?: number[];
  edgeLengthsM?: number[];
  wardNo?: string;
  wardName?: string;
  wardCode?: string;
  townCode?: string;
  
  // NGT & Environmental Buffers
  nearestLakeName: string;
  nearestLakeDistanceM: number;
  lakeBufferStatus: "pass" | "warning" | "violation";
  
  nearestDrainName: string;
  nearestDrainDistanceM: number;
  drainBufferStatus: "pass" | "warning" | "violation";

  // Aviation Clearance
  aaiCczmSurface: string;
  maxPermissibleElevationM: number;
  maxPermissibleHeightM: number;

  // BDA Master Plan 2015/2031 Rules
  plotAreaSqFt: number;
  plotAreaSqM: number;
  permissibleFar: number;
  maxBuiltUpAreaSqFt: number;
  maxBuiltUpAreaSqM: number;
  maxCoveragePct: number;
  maxFloorsAllowed: string;
  setbacks: Setbacks;
  rwhRequiredLiters: number;
  solarMandatory: boolean;

  // Comprehensive Checks List
  checks: DueDiligenceCheck[];
}
