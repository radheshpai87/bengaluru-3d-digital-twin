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

export interface BangaloreOneServiceLinks {
  kaveriEcUrl: string;
  bhoomiRtcUrl: string;
  eAasthiKhataUrl: string;
  bangaloreOnePortalUrl: string;
  bhuNakshaUrl: string;
  rajakaluveEncroachmentUrl: string;
}

export interface OwnershipVerification {
  isGovernmentLand: boolean;
  landCategory: "private_freehold" | "government_reserved" | "bda_allotted" | "buffer_kharab";
  ownershipTitle: string;
  purchaseEligibility: "Purchased / Saleable with Clear Title" | "Government Land (Non-Saleable / Prohibited)" | "Caution: Encroachment Risk";
  khataStatus: "BBMP A-Khata Approved" | "B-Khata (Revenue / Unapproved)" | "Ineligible (Govt Land)";
  bdaAcquisitionStatus: "Clear (No Acquisition Notice)" | "Under BDA Scheme" | "Acquired Govt Land";
  kharabClassification: "A-Kharab Free" | "B-Kharab (Govt Stream/Tank)" | "No Kharab Deduction";
  bangaloreOneServices: BangaloreOneServiceLinks;
  dueDiligenceNotes: string[];
}

export interface LandUseZoning {
  zoneCode: "P&SP" | "R" | "C" | "I" | "P&OS" | "AG";
  zoneName: string;
  isPermissibleForResidential: boolean;
  isPermissibleForCommercial: boolean;
  institutionName?: string;
  zoningViolationMessage?: string;
  cluRequired: boolean;
}

export interface SiteEvaluationResult {
  dataCoverage?: { wards: boolean; lakes: boolean; drains: boolean };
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
  
  // Ownership & Government Land Verification (Bangalore One)
  ownership: OwnershipVerification;
  
  // BDA Master Plan Land-Use Zoning
  zoning: LandUseZoning;
  isBuildingPermitted: boolean;
  prohibitionReason?: string;
  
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
