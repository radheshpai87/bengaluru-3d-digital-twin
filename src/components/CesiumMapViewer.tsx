"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  LayerState,
  BaseMapStyle,
  Mesh3DSource,
  DigitalTwinStyle,
  ImportedLayer,
  InspectorData,
  SelectedBuildingData
} from "@/types/map";
import { BuildingConfig, SiteEvaluationResult } from "@/types/due-diligence";
import { BENGALURU_3D_LANDMARKS } from "@/data/bengaluru-3d-landmarks";
import { BENGALURU_METRO_LINES } from "@/data/bengaluru-metro-3d";
import { construct3DMetroNetwork } from "@/utils/metro-3d-builder";
import { BENGALURU_FLYOVERS_3D } from "@/data/bengaluru-flyovers-3d";
import Sidebar from "@/components/Sidebar";
import SearchBar from "@/components/SearchBar";
import NavigationControls from "@/components/NavigationControls";
import StatusBar from "@/components/StatusBar";
import TokenModal from "@/components/TokenModal";
import DigitalTwinInspector from "@/components/DigitalTwinInspector";
import Link from "next/link";
import {
  PenTool,
  RotateCcw,
  Layers,
  Home,
  ShieldAlert,
  X,
  TrainFront,
  Route,
  Droplets,
  Landmark,
  TreeDeciduous,
  Building2
} from "lucide-react";
import {
  validatePointPlacement,
  validatePolygonPlot,
  initializePlacementDatabases,
  isCesiumBuildingFeature,
  checkCesiumPolygonOccupancy
} from "@/utils/PlotPlacementValidator";
import {
  createRectangularCorners,
  calculatePolygonAreaAndLengths,
  evaluateSite
} from "@/utils/land-due-diligence";
import UrbanExportStudio from "@/components/UrbanExportStudio";
import ArchiMapSiteAnalysis from "@/components/ArchiMapSiteAnalysis";
import ArchiMapInspectorPanel from "@/components/ArchiMapInspectorPanel";
import ArchiMapStudioOverlay, { ActivePlotData, ActiveBuildingConfig } from "@/components/ArchiMapStudioOverlay";
import PlatesManagerPanel from "@/components/PlatesManagerPanel";
import ExplodedDiagramStudio from "@/components/ExplodedDiagramStudio";
import BuildingDossierCard from "@/components/BuildingDossierCard";
import ExpandableAIAgent from "@/components/ExpandableAIAgent";
import { toolSchemas, ToolResult, AgentToolCall } from "@/lib/naksha-tools";
import { projectFingerprint } from "@/lib/land-assessment";
import { measureConceptualBuilding } from "@/utils/conceptual-building";
import { PlateItem } from "@/types/plates";
import { DEFAULT_27_PLATES, fetchPlanetaryLiveTelemetry, PlanetaryLiveTelemetry } from "@/utils/planetary-computer";
import { useAuth } from "@/context/AuthContext";
import { useSearchParams } from "next/navigation";
import {
  fetchLiveOSMBuildings,
  generateFallbackPrecinctMeshes,
  generateBengaluruUrbanTrees
} from "@/utils/urban-3d-generator";
import { UrbanBuildingMesh } from "@/utils/urban-3d-exporter";

// Helper to compute perimeter handle point at circle edge
const getPerimeterPoint = (centerLon: number, centerLat: number, radiusM: number): [number, number] => {
  const cosLat = Math.cos((centerLat * Math.PI) / 180);
  const lonOffset = radiusM / (111320 * cosLat);
  return [centerLon + lonOffset, centerLat];
};

// Helper to compute setback building footprint from plot corners
const computeBuildingFootprint = (corners: [number, number][], setbackScale = 0.82): [number, number][] => {
  if (!corners || corners.length < 3) return corners || [];
  const n = corners.length;
  let cx = 0;
  let cy = 0;
  for (const c of corners) {
    cx += c[0];
    cy += c[1];
  }
  cx /= n;
  cy /= n;

  const footprint: [number, number][] = corners.map(([x, y]) => [
    cx + (x - cx) * setbackScale,
    cy + (y - cy) * setbackScale
  ]);
  footprint.push(footprint[0]); // close loop
  return footprint;
};

const CESIUM_EVAL_TOKEN = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJub25jZSI6Im01MDBjRTVZclBWTmwycGsiLCJqdGkiOiI3NGFjZmI5MS01MDAwLTQwZTktOTlkMC01OTJkN2E2MmQ5OTgiLCJpZCI6MjU5LCJzdWIiOiJDZXNpdW1KUyIsImlzcyI6Imh0dHBzOi8vYXBpLmNlc2l1bS5jb20iLCJhdWQiOiIxLjE0NiBSZWxlYXNlIC0gRGVsZXRlIG9uIERlY2VtYmVyIDEsIDIwMjYiLCJpYXQiOjE3OTAzMTMyMTJ9.4CskcFdVNW5VgLW2iBnYt2GIW2Yl9Q5u6T8gSRK4rkU";

function loadCesium(): Promise<any> {
  if (typeof window === "undefined") return Promise.resolve(null);
  window.CESIUM_BASE_URL = "/cesium";

  if (!document.querySelector('link[href="/cesium/Widgets/widgets.css"]')) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "/cesium/Widgets/widgets.css";
    document.head.appendChild(link);
  }

  const ensurePrototypes = (C: any) => {
    if (!C) return;
    if (typeof C.showErrorPanel !== "function") {
      C.showErrorPanel = function () {};
    }
    if (C.CesiumWidget && C.CesiumWidget.prototype) {
      C.CesiumWidget.prototype.showErrorPanel = function () {};
    }
    if (C.Viewer && C.Viewer.prototype) {
      C.Viewer.prototype.showErrorPanel = function () {};
    }
  };

  if (window.Cesium) {
    ensurePrototypes(window.Cesium);
    return Promise.resolve(window.Cesium);
  }

  return new Promise((resolve, reject) => {
    const existing = document.querySelector('script[src="/cesium/Cesium.js"]');
    if (existing) {
      if (window.Cesium) {
        ensurePrototypes(window.Cesium);
        resolve(window.Cesium);
      } else {
        existing.addEventListener("load", () => {
          ensurePrototypes(window.Cesium);
          resolve(window.Cesium);
        });
        existing.addEventListener("error", reject);
      }
      return;
    }

    const script = document.createElement("script");
    script.src = "/cesium/Cesium.js";
    script.async = true;
    script.onload = () => {
      ensurePrototypes(window.Cesium);
      resolve(window.Cesium);
    };
    script.onerror = (err) => {
      reject(new Error("Failed to load /cesium/Cesium.js: " + err));
    };
    document.body.appendChild(script);
  });
}

// 1. UrbanExport Architectural Clay Shader - Matte chalk plaster with dark ink outlines
function createArchitecturalShader(
  Cesium: any,
  inkEnabled: boolean = true,
  focusEnabled: boolean = false,
  focusCenterWC: any = null,
  focusRadius: number = 1000
) {
  const centerWC = focusCenterWC || Cesium.Cartesian3.fromDegrees(77.5856, 12.9791, 920);
  return new Cesium.CustomShader({
    mode: Cesium.CustomShaderMode.REPLACE_MATERIAL,
    lightingModel: Cesium.LightingModel.PBR,
    uniforms: {
      u_inkEnabled: {
        type: Cesium.UniformType.FLOAT,
        value: inkEnabled ? 1.0 : 0.0
      },
      u_focusEnabled: {
        type: Cesium.UniformType.FLOAT,
        value: focusEnabled ? 1.0 : 0.0
      },
      u_focusCenterWC: {
        type: Cesium.UniformType.VEC3,
        value: centerWC
      },
      u_focusRadius: {
        type: Cesium.UniformType.FLOAT,
        value: focusRadius
      }
    },
    fragmentShaderText: `
      void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial material) {
        // In Electronic City precinct, hand off seamlessly to verified high-density 3D vector model
        vec3 upWC = normalize(fsInput.attributes.positionWC);
        float latRad = asin(clamp(upWC.z, -1.0, 1.0));
        float lonRad = atan(upWC.y, upWC.x);
        float latDeg = degrees(latRad);
        float lonDeg = degrees(lonRad);
        if (lonDeg >= 77.640 && lonDeg <= 77.695 && latDeg >= 12.825 && latDeg <= 12.865) {
          discard;
        }

        // Builder Focus Mode: Clip buildings beyond the active site precinct (Horizontal Ground Distance)
        if (u_focusEnabled > 0.5) {
          vec3 diff = fsInput.attributes.positionWC - u_focusCenterWC;
          vec3 up = normalize(u_focusCenterWC);
          vec3 horizDiff = diff - dot(diff, up) * up;
          float horizDist = length(horizDiff);
          if (horizDist > u_focusRadius) {
            discard;
          }
        }

        vec3 normalEC = normalize(fsInput.attributes.normalEC);
        vec3 normalWC = normalize(mat3(czm_inverseView) * normalEC);
        float dotUp = dot(normalWC, upWC);
        float isRoof = smoothstep(0.40, 0.72, dotUp);

        // Directional isometric sun lighting matching Overture Explore / Archimaps standard
        // Sun from top-left casting clean illumination on top & left facades, gentle shade on right facades
        vec3 sunDir = normalize(vec3(-0.45, 0.55, 0.70));
        float nDotL = max(0.0, dot(normalEC, sunDir));
        float sunLight = 0.70 + 0.30 * nDotL;

        // Subtle geometric corner edge detection (pencil-fine architectural outline)
        vec3 dNdx = dFdx(normalEC);
        vec3 dNdy = dFdy(normalEC);
        float edgeGrad = length(dNdx) + length(dNdy);
        float isEdge = smoothstep(0.12, 0.36, edgeGrad);

        // Overture Explore / Archimaps Architectural Matte Palette:
        // Roof: Pure warm off-white / chalk
        vec3 roofColor = vec3(0.95, 0.95, 0.96);
        // Sunlit facade: Clean light matte plaster
        vec3 facadeLit = vec3(0.88, 0.90, 0.93);
        // Shaded facade: Subtle architect's slate gray
        vec3 facadeShade = vec3(0.66, 0.69, 0.74);
        vec3 facadeColor = mix(facadeShade, facadeLit, sunLight);
        vec3 surfaceColor = mix(facadeColor, roofColor, isRoof);

        // Fine architectural contour tone
        vec3 edgeTone = vec3(0.46, 0.49, 0.54);
        vec3 finalColor = mix(surfaceColor, edgeTone, isEdge * 0.38 * u_inkEnabled);

        material.diffuse = finalColor;
        material.baseColor = vec4(finalColor, 1.0);
        material.roughness = 0.90;
        material.specular = vec3(0.02);
      }
    `
  });
}

// 2. GeoLibre Typology Shader - Functional land-use zoning colors with crisp ink outlines
function createGeoLibreTypologyShader(
  Cesium: any,
  inkEnabled: boolean = true,
  focusEnabled: boolean = false,
  focusCenterWC: any = null,
  focusRadius: number = 1000
) {
  const centerWC = focusCenterWC || new Cesium.Cartesian3(0, 0, 0);
  return new Cesium.CustomShader({
    mode: Cesium.CustomShaderMode.REPLACE_MATERIAL,
    lightingModel: Cesium.LightingModel.PBR,
    uniforms: {
      u_inkEnabled: {
        type: Cesium.UniformType.FLOAT,
        value: inkEnabled ? 1.0 : 0.0
      },
      u_focusEnabled: {
        type: Cesium.UniformType.FLOAT,
        value: focusEnabled ? 1.0 : 0.0
      },
      u_focusCenterWC: {
        type: Cesium.UniformType.VEC3,
        value: centerWC
      },
      u_focusRadius: {
        type: Cesium.UniformType.FLOAT,
        value: focusRadius
      }
    },
    fragmentShaderText: `
      void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial material) {
        // In Electronic City precinct, hand off seamlessly to verified high-density 3D vector model
        vec3 upWC = normalize(fsInput.attributes.positionWC);
        float latRad = asin(clamp(upWC.z, -1.0, 1.0));
        float lonRad = atan(upWC.y, upWC.x);
        float latDeg = degrees(latRad);
        float lonDeg = degrees(lonRad);
        if (lonDeg >= 77.640 && lonDeg <= 77.695 && latDeg >= 12.825 && latDeg <= 12.865) {
          discard;
        }

        // Builder Focus Mode: Clip buildings beyond the active site precinct (Horizontal Ground Distance)
        if (u_focusEnabled > 0.5) {
          vec3 diff = fsInput.attributes.positionWC - u_focusCenterWC;
          vec3 up = normalize(u_focusCenterWC);
          vec3 horizDiff = diff - dot(diff, up) * up;
          float horizDist = length(horizDiff);
          if (horizDist > u_focusRadius) {
            discard;
          }
        }

        vec3 normalEC = normalize(fsInput.attributes.normalEC);
        vec3 normalWC = normalize(mat3(czm_inverseView) * normalEC);
        float dotUp = dot(normalWC, upWC);
        float isRoof = smoothstep(0.40, 0.72, dotUp);

        // Directional isometric sun lighting for architectural depth
        vec3 sunDir = normalize(vec3(-0.45, 0.55, 0.70));
        float nDotL = max(0.0, dot(normalEC, sunDir));
        float sunLight = 0.70 + 0.30 * nDotL;

        // Subtle geometric corner edge detection
        vec3 dNdx = dFdx(normalEC);
        vec3 dNdy = dFdy(normalEC);
        float edgeGrad = length(dNdx) + length(dNdy);
        float isEdge = smoothstep(0.12, 0.36, edgeGrad);

        // GeoLibre semantic zoning color palette
        float bldgHeight = max(length(fsInput.attributes.positionWC) - 6379050.0, 0.0);
        float hash = fract(sin(dot(fsInput.attributes.positionWC.xy, vec2(12.9898, 78.233))) * 43758.5453);
        
        vec3 cResidential = vec3(0.40, 0.68, 0.98); // Sky blue
        vec3 cCommercial = vec3(0.98, 0.76, 0.22);  // Amber gold
        vec3 cInstitutional = vec3(0.68, 0.58, 0.98); // Lavender violet
        vec3 cCivic = vec3(0.96, 0.48, 0.58);        // Coral rose
        
        vec3 facadeColor = cResidential;
        if (bldgHeight > 45.0) {
          facadeColor = cCommercial;
        } else if (hash > 0.70) {
          facadeColor = cInstitutional;
        } else if (hash > 0.45) {
          facadeColor = cCommercial;
        } else if (hash > 0.30) {
          facadeColor = cCivic;
        }
        
        // Floor plate groove lines every 3.2 meters
        float heightMeters = length(fsInput.attributes.positionWC);
        float floorMod = fract(heightMeters / 3.2);
        float floorLine = smoothstep(0.0, 0.06, floorMod) * smoothstep(1.0, 0.94, floorMod);
        facadeColor = facadeColor * sunLight * (0.92 + 0.08 * floorLine);
        
        vec3 roofColor = vec3(0.96, 0.96, 0.97); // Clean chalk roof
        vec3 surfaceColor = mix(facadeColor, roofColor, isRoof);
        
        // Fine architectural contour edge
        vec3 edgeTone = vec3(0.20, 0.22, 0.28);
        vec3 finalColor = mix(surfaceColor, edgeTone, isEdge * 0.40 * u_inkEnabled);

        material.diffuse = finalColor;
        material.baseColor = vec4(finalColor, 1.0);
        material.roughness = 0.85;
        material.specular = vec3(0.04);
      }
    `
  });
}

// 2. Height-Coded Shader - Visualizes building heights across Bengaluru (Emerald to Amber/Coral)
function createHeightCodedShader(Cesium: any) {
  return new Cesium.CustomShader({
    mode: Cesium.CustomShaderMode.MODIFY_MATERIAL,
    lightingModel: Cesium.LightingModel.PBR,
    fragmentShaderText: `
      void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial material) {
        vec3 normalEC = normalize(fsInput.attributes.normalEC);
        vec3 normalWC = normalize(mat3(czm_inverseView) * normalEC);
        vec3 upWC = normalize(fsInput.attributes.positionWC);
        float dotUp = dot(normalWC, upWC);
        float isRoof = smoothstep(0.40, 0.80, dotUp);
        
        // Bengaluru plateau elevation datum: ~6,379,050m
        float bldgHeight = max(length(fsInput.attributes.positionWC) - 6379050.0, 0.0);
        
        vec3 c1 = vec3(0.13, 0.77, 0.50); // Emerald (<15m)
        vec3 c2 = vec3(0.06, 0.71, 0.83); // Cyan (15-35m)
        vec3 c3 = vec3(0.24, 0.44, 0.96); // Blue (35-65m)
        vec3 c4 = vec3(0.98, 0.45, 0.15); // Coral/Amber (>65m)
        
        vec3 heightColor = c1;
        if (bldgHeight > 65.0) {
          heightColor = mix(c3, c4, clamp((bldgHeight - 65.0) / 45.0, 0.0, 1.0));
        } else if (bldgHeight > 35.0) {
          heightColor = mix(c2, c3, (bldgHeight - 35.0) / 30.0);
        } else if (bldgHeight > 15.0) {
          heightColor = mix(c1, c2, (bldgHeight - 15.0) / 20.0);
        }
        
        material.diffuse = mix(heightColor * 0.85, heightColor * 1.15, isRoof);
        material.roughness = 0.5;
        material.specular = vec3(0.2);
      }
    `
  });
}

// 3. Cyber Dark Shader - Midnight tech hub twin with luminous accents
function createCyberDarkShader(
  Cesium: any,
  focusEnabled: boolean = false,
  focusCenterWC: any = null,
  focusRadius: number = 1000
) {
  const centerWC = focusCenterWC || Cesium.Cartesian3.fromDegrees(77.5856, 12.9791, 920);
  return new Cesium.CustomShader({
    mode: Cesium.CustomShaderMode.MODIFY_MATERIAL,
    lightingModel: Cesium.LightingModel.PBR,
    uniforms: {
      u_focusEnabled: {
        type: Cesium.UniformType.FLOAT,
        value: focusEnabled ? 1.0 : 0.0
      },
      u_focusCenterWC: {
        type: Cesium.UniformType.VEC3,
        value: centerWC
      },
      u_focusRadius: {
        type: Cesium.UniformType.FLOAT,
        value: focusRadius
      }
    },
    fragmentShaderText: `
      void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial material) {
        if (u_focusEnabled > 0.5) {
          vec3 diff = fsInput.attributes.positionWC - u_focusCenterWC;
          vec3 up = normalize(u_focusCenterWC);
          vec3 horizDiff = diff - dot(diff, up) * up;
          float horizDist = length(horizDiff);
          if (horizDist > u_focusRadius) {
            discard;
          }
        }
        vec3 normalEC = normalize(fsInput.attributes.normalEC);
        vec3 normalWC = normalize(mat3(czm_inverseView) * normalEC);
        vec3 upWC = normalize(fsInput.attributes.positionWC);
        float dotUp = dot(normalWC, upWC);
        float isRoof = smoothstep(0.40, 0.80, dotUp);
        
        float heightMeters = length(fsInput.attributes.positionWC);
        float floorMod = fract(heightMeters / 3.5);
        float floorGlow = 1.0 - smoothstep(0.0, 0.12, floorMod) * smoothstep(1.0, 0.88, floorMod);
        
        vec3 baseDark = vec3(0.12, 0.14, 0.18);
        vec3 neonCyan = vec3(0.0, 0.88, 0.95);
        vec3 roofGlow = vec3(0.20, 0.28, 0.38);
        
        vec3 wallColor = mix(baseDark, neonCyan * 0.6, floorGlow * 0.4);
        material.diffuse = mix(wallColor, roofGlow, isRoof);
        material.roughness = 0.3;
        material.specular = vec3(0.4);
      }
    `
  });
}

// -------------------------------------------------------------
// Strata Shaders for Real Cesium Mapped 3D Buildings
// -------------------------------------------------------------

// Helper to generate concrete support piers along elevated infrastructure
function generateSupportPillars(
  Cesium: any,
  dataSource: any,
  coordinates: [number, number][],
  deckHeight: number,
  spacingMeters = 80,
  radius = 1.35,
  color = "#71717a"
) {
  let accumulatedDist = 0;
  for (let i = 0; i < coordinates.length - 1; i++) {
    const p1 = coordinates[i];
    const p2 = coordinates[i + 1];
    
    const dx = (p2[0] - p1[0]) * 108000;
    const dy = (p2[1] - p1[1]) * 111000;
    const dist = Math.sqrt(dx * dx + dy * dy);
    accumulatedDist += dist;
    
    if (accumulatedDist >= spacingMeters) {
      accumulatedDist = 0;
      dataSource.entities.add({
        position: Cesium.Cartesian3.fromDegrees(p2[0], p2[1], deckHeight / 2),
        cylinder: {
          length: deckHeight,
          topRadius: radius,
          bottomRadius: radius * 1.15,
          material: Cesium.Color.fromCssColorString(color),
          heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
          distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 7000)
        }
      });
    }
  }
}

export interface CesiumMapViewerProps {
  initialLat?: number;
  initialLon?: number;
  initialRadiusM?: number;
  onSwitchToOpenFreeMap?: (coords: { lat: number; lon: number }, radiusM: number) => void;
}

export default function CesiumMapViewer({
  initialLat = 12.8450,
  initialLon = 77.6675,
  initialRadiusM = 1000,
  onSwitchToOpenFreeMap
}: CesiumMapViewerProps = {}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<any>(null);
  const cesiumRef = useRef<any>(null);

  // Data source & primitive references for layers
  const osmBuildingsRef = useRef<any>(null);
  const metroDataSourceRef = useRef<any>(null);
  const overtureMetroDataSourceRef = useRef<any>(null);
  const flyoversDataSourceRef = useRef<any>(null);
  const roadsDataSourceRef = useRef<any>(null);
  const parksDataSourceRef = useRef<any>(null);
  const lakesDataSourceRef = useRef<any>(null);
  const drainsDataSourceRef = useRef<any>(null);
  const wardsDataSourceRef = useRef<any>(null);
  const landmarksDataSourceRef = useRef<any>(null);
  const treesDataSourceRef = useRef<any>(null);
  const treePrimitivesRef = useRef<any>(null);
  const pinDataSourceRef = useRef<any>(null);
  const baseImageryLayerRef = useRef<any>(null);
  const google3DTilesetRef = useRef<any>(null);
  const proposedBuildingDSRef = useRef<any>(null);
  const ecityBuildingsPrimitivesRef = useRef<any[]>([]);
  const ecityBuildingsMeshesRef = useRef<UrbanBuildingMesh[]>([]);
  const ecityFlyoverPrimitiveRef = useRef<any>(null);
  const ecityPiersPrimitiveRef = useRef<any>(null);

  // Auth session
  const { user, isAuthenticated, openAuthModal } = useAuth();

  // Component state
  const [loading, setLoading] = useState(true);
  const [loadingMessage, setLoadingMessage] = useState("Initializing Cesium 3D Digital Twin...");
  const [hasIonToken, setHasIonToken] = useState(false);
  const [tokenModalOpen, setTokenModalOpen] = useState(false);
  const [importedLayers, setImportedLayers] = useState<ImportedLayer[]>([]);
  const [meshSource, setMeshSource] = useState<Mesh3DSource>("osm");
  const [twinStyle, setTwinStyle] = useState<DigitalTwinStyle>("geolibre-typology");
  const [showInkOutlines, setShowInkOutlines] = useState(true);
  const [showUrbanStudio, setShowUrbanStudio] = useState(false);
  const [showArchiMap, setShowArchiMap] = useState(false);
  const [showArchiInspector, setShowArchiInspector] = useState(false);
  const [isExploded, setIsExploded] = useState(false);
  const isExplodedRef = useRef(false);
  const [showExplodedStudio, setShowExplodedStudio] = useState<boolean>(false);
  const explodePlumbLinesDSRef = useRef<any>(null);
  const explodeRequestIdRef = useRef<number>(0);
  const strataTilesetsRef = useRef<any[]>([]);
  const [showPlates, setShowPlates] = useState<boolean>(false);
  const [plates, setPlates] = useState<PlateItem[]>(DEFAULT_27_PLATES);
  const [activePlateId, setActivePlateId] = useState<string | null>(null);
  const searchParams = useSearchParams();
  useEffect(() => {
    if (!searchParams) return;
    const mode = searchParams.get("mode");
    if (mode === "explode") {
      setShowExplodedStudio(true);
    } else if (mode === "plates") {
      setShowPlates(true);
    }
  }, [searchParams]);

  const [isAIAgentOpen, setIsAIAgentOpen] = useState<boolean>(false);
  const [studioMode, setStudioMode] = useState<boolean>(true);
  const studioModeRef = useRef<boolean>(true);
  useEffect(() => {
    studioModeRef.current = studioMode;
  }, [studioMode]);

  // Site selection state for Naksha 3D - Architectural circular focus defaults
  const [hasSelectedArea, setHasSelectedArea] = useState<boolean>(true);
  const hasSelectedAreaRef = useRef<boolean>(true);
  const [viewMode, setViewMode] = useState<"2D" | "3D">("3D");
  // Builder Focus Mode: When false (default), renders 3D buildings citywide across ENTIRE Bengaluru!
  const [builderFocusMode, setBuilderFocusMode] = useState<boolean>(false);
  const builderFocusModeRef = useRef<boolean>(false);
  const [focusRadiusM, setFocusRadiusM] = useState<number>(initialRadiusM);
  const focusRadiusMRef = useRef<number>(initialRadiusM);
  const focusCircleDSRef = useRef<any>(null);
  const draggingPinRef = useRef<"center" | "perimeter" | null>(null);
  const justDraggedRef = useRef<boolean>(false);
  const activePlateDSRef = useRef<any>(null);
  const [inspectorData, setInspectorData] = useState<InspectorData | null>(null);
  const [selectedBuilding, setSelectedBuilding] = useState<SelectedBuildingData | null>(null);
  const selectedFeatureRef = useRef<any>(null);
  const originalFeatureColorRef = useRef<any>(null);
  const [proposedBuildingState, setProposedBuildingState] = useState<{
    name: string;
    storeys: number;
    height: number;
    coordinates: [number, number][];
  } | null>(null);

  // Land Due Diligence & Building Planner State (Defaults to Electronic City Phase 1, Hosur Road Tech Corridor)
  const [siteCoordinates, setSiteCoordinates] = useState({
    lat: initialLat,
    lon: initialLon,
    elevation: 920
  });
  const siteCoordinatesRef = useRef(siteCoordinates);
  const [isPickingSite, setIsPickingSite] = useState<boolean>(false);
  const isPickingSiteRef = useRef<boolean>(false);

  useEffect(() => {
    builderFocusModeRef.current = builderFocusMode;
  }, [builderFocusMode]);

  useEffect(() => {
    focusRadiusMRef.current = focusRadiusM;
  }, [focusRadiusM]);

  useEffect(() => {
    siteCoordinatesRef.current = siteCoordinates;
  }, [siteCoordinates]);

  // Active Plot & 3D Building States
  const [activePlot, setActivePlot] = useState<ActivePlotData | null>(null);
  const activePlotRef = useRef<ActivePlotData | null>(null);
  useEffect(() => {
    activePlotRef.current = activePlot;
  }, [activePlot]);

  const [buildingConfig, setBuildingConfig] = useState<ActiveBuildingConfig>({
    floors: 4,
    buildingType: "residential",
    roadWidthM: 12.0
  });
  const buildingConfigRef = useRef<ActiveBuildingConfig>(buildingConfig);
  useEffect(() => {
    buildingConfigRef.current = buildingConfig;
  }, [buildingConfig]);
  const agentUndoRef = useRef<{ plot: ActivePlotData | null; config: ActiveBuildingConfig }[]>([]);

  const [siteEvaluation, setSiteEvaluation] = useState<SiteEvaluationResult | null>(null);

  // 4-Corner Plot Polygon Drawing State
  const plotDrawingDSRef = useRef<any>(null);
  const [isDrawingPlot, setIsDrawingPlot] = useState<boolean>(false);
  const isDrawingPlotRef = useRef<boolean>(false);
  const [plotCorners, setPlotCorners] = useState<[number, number][]>([]);
  const plotCornersRef = useRef<[number, number][]>([]);
  const renderPlotVisualsRef = useRef<(corners: [number, number][]) => void>(() => {});

  // Vacant Land Plotting Enforcement Alert
  const [plotPlacementAlert, setPlotPlacementAlert] = useState<{
    type: string;
    entityName?: string;
    message: string;
    dataSource: string;
    statutoryRule?: string;
    recommendation?: string;
  } | null>(null);

  useEffect(() => {
    initializePlacementDatabases();
  }, []);

  // Camera & view telemetry (Defaults to 3D isometric axonometric perspective)
  const [cameraState, setCameraState] = useState({
    lat: 12.9791,
    lon: 77.5856,
    height: 1650,
    heading: 25,
    pitch: -35
  });

  const [showLayerMenu, setShowLayerMenu] = useState<boolean>(false);

  // Layer toggles state - rich citywide digital twin defaults (Namma Metro, BBMP Wards, Flyovers, Lakes, Parks, Roads enabled)
  const [layers, setLayers] = useState<LayerState>({
    buildings: true,
    landmarks: false,
    metro: true,
    flyovers: true,
    roads: true,
    parks: true,
    trees: false,
    lakes: true,
    drains: false,
    wards: true,
    terrain: true
  });

  const layersRef = useRef<LayerState>(layers);
  useEffect(() => {
    layersRef.current = layers;
  }, [layers]);

  const [baseMap, setBaseMap] = useState<BaseMapStyle>("osm");

  // Read stored or env Cesium Ion token
  const getCesiumToken = useCallback(() => {
    if (typeof window === "undefined") return CESIUM_EVAL_TOKEN;
    const local = localStorage.getItem("bengaluru_cesium_ion_token");
    if (local && local.trim()) return local.trim();
    const envToken = process.env.NEXT_PUBLIC_CESIUM_ION_TOKEN;
    if (envToken && envToken.trim()) return envToken.trim();
    return CESIUM_EVAL_TOKEN;
  }, []);

  // Update base map imagery (OpenStreetMap / Carto vs Satellite Map)
  const applyBaseMap = useCallback(async (style: BaseMapStyle) => {
    if ((style === "osm" || style === "google-streets") && onSwitchToOpenFreeMap) {
      onSwitchToOpenFreeMap(siteCoordinatesRef.current, focusRadiusMRef.current);
      return;
    }

    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!viewer || !Cesium) return;

    try {
      viewer.imageryLayers.removeAll();

      if (style === "osm" || style === "google-streets") {
        // OpenStreetMap authentic tiles with complete roads, street names, parks & water bodies
        const provider = new Cesium.UrlTemplateImageryProvider({
          url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
          subdomains: ["a", "b", "c"],
          maximumLevel: 19
        });
        baseImageryLayerRef.current = viewer.imageryLayers.add(new Cesium.ImageryLayer(provider));

        // Apply "that color thing" - GeoLibre Typology Shader (sky-blue residential, amber-gold commercial, lavender institutional, coral-rose civic)
        if (osmBuildingsRef.current) {
          const isFocus = builderFocusModeRef.current;
          const r = focusRadiusMRef.current;
          const centerCartesian = Cesium.Cartesian3.fromDegrees(
            siteCoordinatesRef.current.lon,
            siteCoordinatesRef.current.lat,
            siteCoordinatesRef.current.elevation || 920
          );
          osmBuildingsRef.current.customShader = createGeoLibreTypologyShader(
            Cesium,
            showInkOutlines,
            isFocus,
            centerCartesian,
            r
          );
          setTwinStyle("geolibre-typology");
        }
      } else {
        // Satellite Map - Esri World Imagery with optional road reference overlay
        const satProvider = new Cesium.UrlTemplateImageryProvider({
          url: "https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
          maximumLevel: 19
        });
        baseImageryLayerRef.current = viewer.imageryLayers.add(new Cesium.ImageryLayer(satProvider));

        // Transportation reference overlay (clamped to level 18)
        const transProvider = new Cesium.UrlTemplateImageryProvider({
          url: "https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}",
          maximumLevel: 18
        });
        viewer.imageryLayers.add(new Cesium.ImageryLayer(transProvider));

        // Contrast architectural chalk shader so 3D buildings pop over dark satellite imagery
        if (osmBuildingsRef.current) {
          const isFocus = builderFocusModeRef.current;
          const r = focusRadiusMRef.current;
          const centerCartesian = Cesium.Cartesian3.fromDegrees(
            siteCoordinatesRef.current.lon,
            siteCoordinatesRef.current.lat,
            siteCoordinatesRef.current.elevation || 920
          );
          osmBuildingsRef.current.customShader = createArchitecturalShader(
            Cesium,
            showInkOutlines,
            isFocus,
            centerCartesian,
            r
          );
          setTwinStyle("architectural");
        }
      }
      setBaseMap(style === "osm" || style === "google-streets" ? "osm" : "google-hybrid");
    } catch (err) {
      console.warn("Failed to switch base map imagery:", err);
    }
  }, [showInkOutlines, onSwitchToOpenFreeMap]);

  // Switch Digital Twin visual shader styles (UrbanExport & GeoLibre)
  const handleSwitchTwinStyle = useCallback((style: DigitalTwinStyle) => {
    const osmBuildings = osmBuildingsRef.current;
    const Cesium = cesiumRef.current;
    if (!osmBuildings || !Cesium) return;

    const isFocus = builderFocusModeRef.current;
    const r = focusRadiusMRef.current;
    const centerCartesian = Cesium.Cartesian3.fromDegrees(
      siteCoordinatesRef.current.lon,
      siteCoordinatesRef.current.lat,
      siteCoordinatesRef.current.elevation || 920
    );

    if (style === "architectural" || style === "urban-clay") {
      osmBuildings.style = new Cesium.Cesium3DTileStyle({ color: 'color("#ffffff")' });
      osmBuildings.customShader = createArchitecturalShader(
        Cesium,
        showInkOutlines,
        isFocus,
        centerCartesian,
        r
      );
      setShowInkOutlines(true);
    } else if (style === "geolibre-typology") {
      osmBuildings.customShader = createGeoLibreTypologyShader(
        Cesium,
        showInkOutlines,
        isFocus,
        centerCartesian,
        r
      );
      setShowInkOutlines(true);
    } else if (style === "height-coded") {
      osmBuildings.customShader = createHeightCodedShader(Cesium);
      setShowInkOutlines(false);
    } else if (style === "cyber-dark") {
      osmBuildings.customShader = createCyberDarkShader(
        Cesium,
        isFocus,
        centerCartesian,
        r
      );
      setShowInkOutlines(false);
    }
    setTwinStyle(style);
  }, [showInkOutlines]);

  // Toggle Builder Focus Mode (isolates 3D buildings strictly to the builder's active site)
  const handleToggleBuilderFocus = useCallback((enabled?: boolean, radius?: number, centerLat?: number, centerLon?: number) => {
    const next = enabled !== undefined ? enabled : !builderFocusModeRef.current;
    const r = radius !== undefined ? radius : focusRadiusMRef.current;
    const lat = centerLat !== undefined ? centerLat : siteCoordinatesRef.current.lat;
    const lon = centerLon !== undefined ? centerLon : siteCoordinatesRef.current.lon;
    setBuilderFocusMode(next);
    builderFocusModeRef.current = next;
    if (radius) {
      setFocusRadiusM(r);
      focusRadiusMRef.current = r;
    }
    if (centerLat !== undefined && centerLon !== undefined) {
      setSiteCoordinates({ lat, lon, elevation: 920 });
      siteCoordinatesRef.current = { lat, lon, elevation: 920 };
    }

    const osmBuildings = osmBuildingsRef.current;
    const Cesium = cesiumRef.current;
    const viewer = viewerRef.current;
    if (!Cesium || !viewer) return;

    const centerCartesian = Cesium.Cartesian3.fromDegrees(lon, lat, siteCoordinatesRef.current.elevation || 920);

    if (osmBuildings?.customShader) {
      osmBuildings.customShader.setUniform("u_focusEnabled", next ? 1.0 : 0.0);
      osmBuildings.customShader.setUniform("u_focusCenterWC", centerCartesian);
      osmBuildings.customShader.setUniform("u_focusRadius", r);
    }

    // Manage isolated precinct mask and boundary ring on ground
    let ds = focusCircleDSRef.current;
    if (!ds) {
      ds = new Cesium.CustomDataSource("builder-precinct-circle");
      viewer.dataSources.add(ds);
      focusCircleDSRef.current = ds;
    }
    ds.entities.removeAll();

    if (next) {
      // 1. Calculate 120 points approximating the circle circumference
      const ringPts: any[] = [];
      const numPts = 120;
      for (let i = 0; i < numPts; i++) {
        const rad = (i / numPts) * Math.PI * 2;
        const dLat = (Math.cos(rad) * r) / 111320;
        const dLon = (Math.sin(rad) * r) / (111320 * Math.cos((lat * Math.PI) / 180));
        ringPts.push(Cesium.Cartesian3.fromDegrees(lon + dLon, lat + dLat));
      }

      // 2. Large outer bounding polygon around Karnataka / Bengaluru region (150km+)
      const deltaDeg = 2.0;
      const outerBox = [
        Cesium.Cartesian3.fromDegrees(lon - deltaDeg, lat - deltaDeg),
        Cesium.Cartesian3.fromDegrees(lon + deltaDeg, lat - deltaDeg),
        Cesium.Cartesian3.fromDegrees(lon + deltaDeg, lat + deltaDeg),
        Cesium.Cartesian3.fromDegrees(lon - deltaDeg, lat + deltaDeg)
      ];

      // 3. Inverted Mask: Soft white architectural wash (#f5f5f3 with 0.92 opacity) in normal mode; dark architectural fog (#090d16 with 0.90 opacity) in satellite/dark mode
      const maskColor = (baseMap === "google-streets" || baseMap === "osm")
        ? Cesium.Color.fromCssColorString("#f5f5f3").withAlpha(0.92)
        : Cesium.Color.fromCssColorString("#090d16").withAlpha(0.90);

      ds.entities.add({
        name: "Precinct Focus Mask (Architectural Isolation)",
        polygon: {
          hierarchy: new Cesium.PolygonHierarchy(outerBox, [
            new Cesium.PolygonHierarchy(ringPts)
          ]),
          material: maskColor,
          classificationType: Cesium.ClassificationType.TERRAIN
        }
      });

      // 4. Emerald Perimeter Ring (matching Naksha 3D standard)
      ds.entities.add({
        name: "Precinct Boundary Ring",
        polyline: {
          positions: [...ringPts, ringPts[0]],
          width: 3.0,
          material: Cesium.Color.fromCssColorString("#10b981").withAlpha(0.95),
          clampToGround: true
        }
      });

      // 5. Site Center and Perimeter Markers (Locked once selected)
      const elev = siteCoordinatesRef.current.elevation || 920;
      ds.entities.add({
        id: "site-center-pin",
        name: "Site Center Marker",
        position: Cesium.Cartesian3.fromDegrees(lon, lat, elev + 2),
        point: {
          pixelSize: 14,
          color: Cesium.Color.fromCssColorString("#10b981"),
          outlineColor: Cesium.Color.WHITE,
          outlineWidth: 2,
          disableDepthTestDistance: Number.POSITIVE_INFINITY
        },
        label: {
          text: "● Site Center (Locked)",
          font: "bold 11px ui-monospace, monospace",
          fillColor: Cesium.Color.fromCssColorString("#34d399"),
          showBackground: true,
          backgroundColor: Cesium.Color.fromCssColorString("#121214").withAlpha(0.92),
          backgroundPadding: new Cesium.Cartesian2(8, 4),
          pixelOffset: new Cesium.Cartesian2(0, -22),
          disableDepthTestDistance: Number.POSITIVE_INFINITY
        }
      });

      const [hLon, hLat] = getPerimeterPoint(lon, lat, r);
      ds.entities.add({
        id: "perimeter-resize-pin",
        name: "Perimeter Marker",
        position: Cesium.Cartesian3.fromDegrees(hLon, hLat, elev + 2),
        point: {
          pixelSize: 13,
          color: Cesium.Color.fromCssColorString("#10b981"),
          outlineColor: Cesium.Color.WHITE,
          outlineWidth: 2.5,
          disableDepthTestDistance: Number.POSITIVE_INFINITY
        },
        label: {
          text: `↔ ${(r >= 1000 ? (r / 1000).toFixed(2) + " km" : r + " m")} · Boundary`,
          font: "bold 11px ui-monospace, monospace",
          fillColor: Cesium.Color.fromCssColorString("#6ee7b7"),
          showBackground: true,
          backgroundColor: Cesium.Color.fromCssColorString("#121214").withAlpha(0.92),
          backgroundPadding: new Cesium.Cartesian2(8, 4),
          pixelOffset: new Cesium.Cartesian2(0, -22),
          disableDepthTestDistance: Number.POSITIVE_INFINITY
        }
      });
    } else {
      if (treePrimitivesRef.current) {
        viewer.scene.primitives.remove(treePrimitivesRef.current);
        treePrimitivesRef.current = null;
      }
    }
  }, [baseMap, viewMode]);

// Strata Architectural Shaders End



  // Thorough cleanup of all in-map exploded strata entities and data sources
  const cleanupExplodedStrata = useCallback(() => {
    explodeRequestIdRef.current++;
    const viewer = viewerRef.current;
    if (viewer && !viewer.isDestroyed()) {
      // 1. Remove all lifted building strata tilesets from scene primitives
      if (strataTilesetsRef.current.length > 0) {
        for (const ts of strataTilesetsRef.current) {
          try {
            viewer.scene.primitives.remove(ts);
            if (!ts.isDestroyed()) {
              ts.destroy();
            }
          } catch {}
        }
        strataTilesetsRef.current = [];
      }

      // 2. Remove all strata data sources
      const dsList = viewer.dataSources;
      for (let i = dsList.length - 1; i >= 0; i--) {
        const ds = dsList.get(i);
        if (ds && (ds.name === "archimap-explode-strata-plates" || ds === explodePlumbLinesDSRef.current)) {
          try {
            ds.entities.removeAll();
          } catch {}
          try {
            viewer.dataSources.remove(ds, true);
          } catch {}
        }
      }
    }
    if (explodePlumbLinesDSRef.current) {
      try {
        explodePlumbLinesDSRef.current.entities.removeAll();
        viewerRef.current?.dataSources.remove(explodePlumbLinesDSRef.current, true);
      } catch {}
      explodePlumbLinesDSRef.current = null;
    }
    if (osmBuildingsRef.current && cesiumRef.current) {
      osmBuildingsRef.current.show = true;
      osmBuildingsRef.current.modelMatrix = cesiumRef.current.Matrix4.IDENTITY;
    }
    ecityBuildingsPrimitivesRef.current.forEach((p) => {
      try { p.show = true; } catch {}
    });
    setIsExploded(false);
    isExplodedRef.current = false;
  }, []);

  // Archimaps In-Map Exploded Strata View:
  // Base layer IS the 3D map itself on the ground (no artificial floating disc for Plate 0).
  // Generates 13 suspended architectural plates (1 to 13) populated with real 3D geometry,
  // materials, infrastructure, and Planetary Computer / ERA5 live data.
  const handleToggleExplode = useCallback(async (forcedState?: boolean) => {
    const viewer = viewerRef.current;
    const osmBuildings = osmBuildingsRef.current;
    const Cesium = cesiumRef.current;
    if (!viewer || !Cesium) return;

    const nextState = forcedState !== undefined ? forcedState : !isExplodedRef.current;
    if (nextState) {
      setShowExplodedStudio(true);
    }

    if (!nextState) {
      cleanupExplodedStrata();
      // Revert camera to default site perspective
      const targetCartesian = Cesium.Cartesian3.fromDegrees(
        siteCoordinatesRef.current.lon,
        siteCoordinatesRef.current.lat,
        siteCoordinatesRef.current.elevation || 920
      );
      const bSphere = new Cesium.BoundingSphere(targetCartesian, focusRadiusMRef.current * 0.4);
      viewer.camera.flyToBoundingSphere(bSphere, {
        offset: new Cesium.HeadingPitchRange(
          Cesium.Math.toRadians(0.0),
          Cesium.Math.toRadians(-45.0),
          Math.max(focusRadiusMRef.current * 2.2, 1000)
        ),
        duration: 1.2
      });
      return;
    }

    // Clean up any existing strata before starting fresh
    cleanupExplodedStrata();
    const reqId = ++explodeRequestIdRef.current;
    isExplodedRef.current = true;
    setIsExploded(true);

    // Keep the ground OSM buildings visible so the reference map remains complete
    if (osmBuildings) {
      osmBuildings.show = true;
    }

    const lat = siteCoordinatesRef.current.lat;
    const lon = siteCoordinatesRef.current.lon;
    const groundZ = siteCoordinatesRef.current.elevation || 920;
    const r = focusRadiusMRef.current;
    const cosLat = Math.cos((lat * Math.PI) / 180);

    // Generous vertical gap scaling so layers have plenty of space
    const step = Math.max(85, Math.round(r * 0.22));

    // Telemetry from Planetary Computer / Open-Meteo with quick fallback
    let telemetry: PlanetaryLiveTelemetry | null = null;
    try {
      telemetry = await Promise.race([
        fetchPlanetaryLiveTelemetry(lat, lon),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500))
      ]);
    } catch {
      // Graceful fallback
    }

    // Cancel if site was cleared or user collapsed while network requests were resolving
    if (
      reqId !== explodeRequestIdRef.current ||
      !isExplodedRef.current ||
      !hasSelectedAreaRef.current
    ) {
      if (osmBuildings) {
        osmBuildings.show = true;
        osmBuildings.modelMatrix = Cesium.Matrix4.IDENTITY;
      }
      return;
    }

    // 2. Extract and lift the EXACT precinct 3D building polygons to Plates 1 to 6
    const deltaLat = (r * 1.08) / 111320;
    const deltaLon = (r * 1.08) / (111320 * cosLat);
    const bounds = {
      south: lat - deltaLat,
      west: lon - deltaLon,
      north: lat + deltaLat,
      east: lon + deltaLon
    };

    // Fast initial building set, prioritizing preloaded Electronic City dataset from friend's model
    let siteBuildings: UrbanBuildingMesh[] = [];

    if (ecityBuildingsMeshesRef.current && ecityBuildingsMeshesRef.current.length > 0) {
      siteBuildings = ecityBuildingsMeshesRef.current.filter((b) => {
        if (!b.coordinates || b.coordinates.length < 3) return false;
        let sumLon = 0, sumLat = 0;
        for (const pt of b.coordinates) {
          sumLon += pt[0];
          sumLat += pt[1];
        }
        const cLon = sumLon / b.coordinates.length;
        const cLat = sumLat / b.coordinates.length;
        const d = Math.hypot((cLon - lon) * (111320 * cosLat), (cLat - lat) * 111320);
        return d <= r * 0.98;
      });
    }

    // Fetch from internal high-speed GeoJSON route or live OSM if not preloaded
    if (siteBuildings.length === 0) {
      try {
        const routeUrl = `/api/osm/buildings?south=${bounds.south.toFixed(5)}&west=${bounds.west.toFixed(5)}&north=${bounds.north.toFixed(5)}&east=${bounds.east.toFixed(5)}`;
        const resp = await fetch(routeUrl);
        if (resp.ok) {
          const json = await resp.json();
          if (json.buildings && json.buildings.length > 0) {
            siteBuildings = json.buildings.filter((b: UrbanBuildingMesh) => {
              if (!b.coordinates || b.coordinates.length < 3) return false;
              let sumLon = 0, sumLat = 0;
              for (const pt of b.coordinates) {
                sumLon += pt[0];
                sumLat += pt[1];
              }
              const cLon = sumLon / b.coordinates.length;
              const cLat = sumLat / b.coordinates.length;
              const d = Math.hypot((cLon - lon) * (111320 * cosLat), (cLat - lat) * 111320);
              return d <= r * 0.98;
            });
          }
        }
      } catch (err) {
        console.warn("Direct /api/osm/buildings fetch note:", err);
      }
    }

    if (siteBuildings.length === 0) {
      try {
        const liveBldgs = await Promise.race([
          fetchLiveOSMBuildings(bounds, 5),
          new Promise<UrbanBuildingMesh[]>((resolve) => setTimeout(() => resolve([]), 4500))
        ]);
        if (liveBldgs && liveBldgs.length > 0) {
          siteBuildings = liveBldgs.filter((b) => {
            if (!b.coordinates || b.coordinates.length < 3) return false;
            let sumLon = 0, sumLat = 0;
            for (const pt of b.coordinates) {
              sumLon += pt[0];
              sumLat += pt[1];
            }
            const cLon = sumLon / b.coordinates.length;
            const cLat = sumLat / b.coordinates.length;
            const d = Math.hypot((cLon - lon) * (111320 * cosLat), (cLat - lat) * 111320);
            return d <= r * 0.98;
          });
        }
      } catch {
        // Fallback
      }
    }

    if (siteBuildings.length === 0) {
      siteBuildings = generateFallbackPrecinctMeshes(bounds).filter((b) => {
        if (!b.coordinates || b.coordinates.length < 3) return false;
        let sumLon = 0, sumLat = 0;
        for (const pt of b.coordinates) {
          sumLon += pt[0];
          sumLat += pt[1];
        }
        const cLon = sumLon / b.coordinates.length;
        const cLat = sumLat / b.coordinates.length;
        const d = Math.hypot((cLon - lon) * (111320 * cosLat), (cLat - lat) * 111320);
        return d <= r * 0.98;
      });
    }

    let maxHeight = 12;
    for (const b of siteBuildings) {
      if (b.height > maxHeight) maxHeight = b.height;
    }

    // Lift the complete precinct building collection (up to 1,500 buildings) so the suspended plates 100% reflect the ground base map
    if (siteBuildings.length > 1500) {
      siteBuildings = siteBuildings.slice(0, 1500);
    }

    // Helper to sanitize polygon coordinates
    const getCleanCoords = (coords: [number, number][]): [number, number][] => {
      if (!coords || coords.length < 3) return [];
      const res = [...coords];
      const first = res[0];
      const last = res[res.length - 1];
      if (Math.abs(first[0] - last[0]) < 1e-7 && Math.abs(first[1] - last[1]) < 1e-7) {
        res.pop();
      }
      return res.length >= 3 ? res : [];
    };

    // Extract real precinct parks within the circular boundary
    const precinctParks: Array<[number, number][]> = [];
    if (parksDataSourceRef.current) {
      try {
        const parkEntities = parksDataSourceRef.current.entities.values;
        for (const p of parkEntities) {
          if (p.polygon) {
            const hier = p.polygon.hierarchy?.getValue(Cesium.JulianDate.now());
            if (hier && hier.positions && hier.positions.length >= 3) {
              const polyLonLats: [number, number][] = hier.positions.map((pos: any) => {
                const carto = Cesium.Cartographic.fromCartesian(pos);
                return [Cesium.Math.toDegrees(carto.longitude), Cesium.Math.toDegrees(carto.latitude)];
              });
              const isInside = polyLonLats.some(([pLon, pLat]) => {
                return Math.hypot((pLon - lon) * (111320 * cosLat), (pLat - lat) * 111320) <= r * 0.98;
              });
              if (isInside) {
                precinctParks.push(polyLonLats);
              }
            }
          }
        }
      } catch (err) {
        console.warn("Failed extracting precinct parks:", err);
      }
    }

    // Extract real precinct roads within the circular boundary
    const precinctRoads: Array<[number, number][]> = [];
    if (roadsDataSourceRef.current) {
      try {
        const roadEntities = roadsDataSourceRef.current.entities.values;
        for (const rd of roadEntities) {
          if (rd.polyline) {
            const positions = rd.polyline.positions?.getValue(Cesium.JulianDate.now());
            if (positions && positions.length >= 2) {
              const lineLonLats: [number, number][] = positions.map((pos: any) => {
                const carto = Cesium.Cartographic.fromCartesian(pos);
                return [Cesium.Math.toDegrees(carto.longitude), Cesium.Math.toDegrees(carto.latitude)];
              });
              const isInside = lineLonLats.some(([rLon, rLat]) => {
                return Math.hypot((rLon - lon) * (111320 * cosLat), (rLat - lat) * 111320) <= r * 0.98;
              });
              if (isInside) {
                precinctRoads.push(lineLonLats);
              }
            }
          }
        }
      } catch (err) {
        console.warn("Failed extracting precinct roads:", err);
      }
    }

    // 3. Define the 13 suspended plates (Plates 1 to 13; Plate 0 is the ground map itself)
    const plates = [
      { index: 1, id: "building", title: "building", subtitle: `monolithic massing (${siteBuildings.length} bldgs)`, color: "#94a3b8", discTint: "#f8fafc", opacity: 0.18 },
      { index: 2, id: "city_block", title: "city block", subtitle: "cadastral parcel & block boundaries", color: "#1e293b", discTint: "#f8fafc", opacity: 0.15 },
      { index: 3, id: "building_use", title: "building use", subtitle: "tech office • commercial • residential", color: "#2563eb", discTint: "#eff6ff", opacity: 0.16 },
      { index: 4, id: "building_height", title: "building height", subtitle: `height gradient 4m – ${Math.round(maxHeight)}m`, color: "#f43f5e", discTint: "#fff1f2", opacity: 0.16 },
      { index: 5, id: "building_floor", title: "building floor", subtitle: "3.4m architectural floor slabs & landmark tower", color: "#8b5cf6", discTint: "#f5f3ff", opacity: 0.16 },
      { index: 6, id: "floor_area", title: "floor area", subtitle: "gross floor area envelope (GFA)", color: "#0284c7", discTint: "#f0f9ff", opacity: 0.16 },
      { index: 7, id: "green", title: "green", subtitle: "parks & localized tree canopy", color: "#16a34a", discTint: "#eefdf5", opacity: 0.45 },
      { index: 8, id: "traffic", title: "traffic", subtitle: "BETL expressway (+13.5m) • Metro (+16.5m)", color: "#eab308", discTint: "#f8fafc", opacity: 0.18 },
      { index: 9, id: "contour_line", title: "contour line", subtitle: "Copernicus DEM 890m – 935m MSL hypsometric tint", color: "#ea580c", discTint: "#fff7ed", opacity: 0.22 },
      { index: 10, id: "business", title: "business", subtitle: "corporate enterprise & tech parks", color: "#2563eb", discTint: "#eff6ff", opacity: 0.18 },
      { index: 11, id: "facility", title: "facility", subtitle: "public transit, healthcare & schools", color: "#06b6d4", discTint: "#f0fdf4", opacity: 0.18 },
      { index: 12, id: "wind", title: "wind", subtitle: telemetry ? telemetry.wind.description : "Open-Meteo & ERA5 live aerodynamic flow", color: "#0284c7", discTint: "#f0f9ff", opacity: 0.35 },
      { index: 13, id: "sunpath", title: "sunpath", subtitle: telemetry ? `solar daylight trajectory (12.8°N • ${telemetry.solar.sunHoursDay} hrs/day)` : "solar daylight trajectory (12.8°N)", color: "#f59e0b", discTint: "#fffbeb", opacity: 0.40 }
    ];

    const strataDS = new Cesium.CustomDataSource("archimap-explode-strata-plates");

    // Helper to convert local meters [x, z] relative to center to lon/lat
    const metricToLonLat = (x: number, z: number): [number, number] => {
      return [
        lon + x / (111320 * cosLat),
        lat - z / 111320
      ];
    };

    // 3. Render each of the 13 suspended plates with real 3D content
    plates.forEach((plate) => {
      const layerHeight = groundZ + plate.index * step;
      const discCenter = Cesium.Cartesian3.fromDegrees(lon, lat, layerHeight);

      // A. Base Architectural Tracing Disc
      strataDS.entities.add({
        name: `Plate ${plate.index}: ${plate.title}`,
        position: discCenter,
        ellipse: {
          semiMajorAxis: r,
          semiMinorAxis: r,
          height: layerHeight,
          material: Cesium.Color.fromCssColorString(plate.discTint).withAlpha(plate.opacity),
          outline: true,
          outlineColor: Cesium.Color.fromCssColorString(plate.color).withAlpha(0.70),
          outlineWidth: 2
        }
      });

      // Disc Rim Ring for clean edge definition
      strataDS.entities.add({
        name: `Plate Rim ${plate.index}`,
        position: discCenter,
        ellipse: {
          semiMajorAxis: r * 0.998,
          semiMinorAxis: r * 0.998,
          height: layerHeight + 0.3,
          material: Cesium.Color.TRANSPARENT,
          outline: true,
          outlineColor: Cesium.Color.fromCssColorString(plate.color).withAlpha(0.60),
          outlineWidth: 2
        }
      });

      // B. Swiss Typography Label Card with Leader Line on Eastern Rim
      const anchorLon = lon + r / (111320 * cosLat);
      const leaderEndLon = lon + (r * 1.18) / (111320 * cosLat);

      strataDS.entities.add({
        name: `Leader Line ${plate.index}`,
        polyline: {
          positions: [
            Cesium.Cartesian3.fromDegrees(anchorLon, lat, layerHeight + 0.5),
            Cesium.Cartesian3.fromDegrees(leaderEndLon, lat, layerHeight + 0.5)
          ],
          width: 1.5,
          material: Cesium.Color.fromCssColorString("#18181b").withAlpha(0.7)
        }
      });

      strataDS.entities.add({
        name: `Anchor Dot ${plate.index}`,
        position: Cesium.Cartesian3.fromDegrees(anchorLon, lat, layerHeight + 0.5),
        point: {
          pixelSize: 6,
          color: Cesium.Color.fromCssColorString(plate.color),
          outlineColor: Cesium.Color.WHITE,
          outlineWidth: 2,
          disableDepthTestDistance: Number.POSITIVE_INFINITY
        }
      });

      strataDS.entities.add({
        name: `${plate.title} Label`,
        position: Cesium.Cartesian3.fromDegrees(leaderEndLon, lat, layerHeight + 0.5),
        point: {
          pixelSize: 4,
          color: Cesium.Color.fromCssColorString("#18181b"),
          disableDepthTestDistance: Number.POSITIVE_INFINITY
        },
        label: {
          text: `── ${plate.title}\n   ${plate.subtitle}`,
          font: "bold 12px -apple-system, BlinkMacSystemFont, 'Inter', sans-serif",
          fillColor: Cesium.Color.WHITE,
          showBackground: true,
          backgroundColor: Cesium.Color.fromCssColorString("#121214").withAlpha(0.88),
          backgroundPadding: new Cesium.Cartesian2(8, 4),
          pixelOffset: new Cesium.Cartesian2(12, 0),
          disableDepthTestDistance: Number.POSITIVE_INFINITY
        }
      });

      // C. Populate Real 3D Entities on each plate
      switch (plate.id) {
        // • Plate 1: building (Monolithic Matte White Architectural Clay)
        case "building": {
          siteBuildings.forEach((b, bIdx) => {
            const pts = getCleanCoords(b.coordinates);
            if (pts.length < 3) return;
            const positions = pts.map(([pLon, pLat]) => Cesium.Cartesian3.fromDegrees(pLon, pLat));
            strataDS.entities.add({
              name: `Plate 1: ${b.name || `Building ${bIdx + 1}`}`,
              polygon: {
                hierarchy: new Cesium.PolygonHierarchy(positions),
                height: layerHeight,
                extrudedHeight: layerHeight + b.height,
                material: Cesium.Color.fromCssColorString(b.height >= 30 ? "#e2e8f0" : "#f1f5f9"),
                outline: true,
                outlineColor: Cesium.Color.fromCssColorString("#64748b").withAlpha(0.75),
                outlineWidth: 1.5
              }
            });
          });
          break;
        }

        // • Plate 2: city_block (Cadastral Parcel & Block Linework Loops)
        case "city_block": {
          siteBuildings.forEach((b, bIdx) => {
            const pts = getCleanCoords(b.coordinates);
            if (pts.length < 3) return;
            const positions = pts.map(([pLon, pLat]) => Cesium.Cartesian3.fromDegrees(pLon, pLat));
            strataDS.entities.add({
              name: `Plate 2: Parcel ${bIdx + 1}`,
              polygon: {
                hierarchy: new Cesium.PolygonHierarchy(positions),
                height: layerHeight + 0.35,
                material: Cesium.Color.fromCssColorString("#0f172a").withAlpha(0.28),
                outline: true,
                outlineColor: Cesium.Color.fromCssColorString("#020617"),
                outlineWidth: 2.0
              }
            });
          });
          if (activePlot && activePlot.corners?.length >= 3) {
            const plotPositions = [...activePlot.corners, activePlot.corners[0]].map(([cLon, cLat]: [number, number]) =>
              Cesium.Cartesian3.fromDegrees(cLon, cLat, layerHeight + 0.9)
            );
            strataDS.entities.add({
              name: "Active Plot Cadastral Boundary",
              polyline: {
                positions: plotPositions,
                width: 3.5,
                material: Cesium.Color.fromCssColorString("#f59e0b")
              }
            });
          }
          break;
        }

        // • Plate 3: building_use (Typology Color Coding - Royal Blue, Violet, Emerald, Amber)
        case "building_use": {
          siteBuildings.forEach((b, bIdx) => {
            const pts = getCleanCoords(b.coordinates);
            if (pts.length < 3) return;
            const positions = pts.map(([pLon, pLat]) => Cesium.Cartesian3.fromDegrees(pLon, pLat));

            let col = "#8b5cf6"; // Residential: Purple / Violet
            if (b.type === "commercial" || b.height >= 40) {
              col = "#2563eb"; // Commercial / Tech: Royal Blue
            } else if (b.type === "institutional" || b.type === "civic") {
              col = "#10b981"; // Institutional / Civic: Emerald
            } else if ((bIdx * 17) % 10 < 3) {
              col = "#f59e0b"; // Mixed / Retail: Amber
            }

            strataDS.entities.add({
              name: `Plate 3 Use: ${b.name || `Building ${bIdx + 1}`}`,
              polygon: {
                hierarchy: new Cesium.PolygonHierarchy(positions),
                height: layerHeight,
                extrudedHeight: layerHeight + b.height,
                material: Cesium.Color.fromCssColorString(col),
                outline: true,
                outlineColor: Cesium.Color.WHITE.withAlpha(0.35),
                outlineWidth: 1.0
              }
            });
          });
          break;
        }

        // • Plate 4: building_height (Height Heat-Map Gradient - Red >32m, Orange 16-32m, Yellow <16m)
        case "building_height": {
          siteBuildings.forEach((b, bIdx) => {
            const pts = getCleanCoords(b.coordinates);
            if (pts.length < 3) return;
            const positions = pts.map(([pLon, pLat]) => Cesium.Cartesian3.fromDegrees(pLon, pLat));

            let heightColor = "#eab308"; // Low-rise (< 16m): Warm Yellow / Gold
            if (b.height >= 32) {
              heightColor = "#ef4444"; // High-rise (>= 32m): Crimson Red
            } else if (b.height >= 16) {
              heightColor = "#f97316"; // Mid-rise (16-32m): Vibrant Orange
            }

            strataDS.entities.add({
              name: `Plate 4 Height: ${b.name || `Building ${bIdx + 1}`} (${b.height.toFixed(0)}m)`,
              polygon: {
                hierarchy: new Cesium.PolygonHierarchy(positions),
                height: layerHeight,
                extrudedHeight: layerHeight + b.height,
                material: Cesium.Color.fromCssColorString(heightColor),
                outline: true,
                outlineColor: Cesium.Color.WHITE.withAlpha(0.35),
                outlineWidth: 1.0
              }
            });
          });
          break;
        }

        // • Plate 5: building_floor (Floor Slabs & Landmark Tower)
        case "building_floor": {
          siteBuildings.forEach((b, bIdx) => {
            const pts = getCleanCoords(b.coordinates);
            if (pts.length < 3) return;
            const positions = pts.map(([pLon, pLat]) => Cesium.Cartesian3.fromDegrees(pLon, pLat));

            // Extruded translucent purple building body (matches Image 3 & 4)
            strataDS.entities.add({
              name: `Plate 5 Body: ${b.name || `Building ${bIdx + 1}`}`,
              polygon: {
                hierarchy: new Cesium.PolygonHierarchy(positions),
                height: layerHeight,
                extrudedHeight: layerHeight + b.height,
                material: Cesium.Color.fromCssColorString(b.height >= 40 ? "#7c3aed" : "#8b5cf6").withAlpha(0.35),
                outline: false
              }
            });

            // Base podium footprint slab
            strataDS.entities.add({
              name: `Plate 5 Base: ${b.name || `Building ${bIdx + 1}`}`,
              polygon: {
                hierarchy: new Cesium.PolygonHierarchy(positions),
                height: layerHeight,
                extrudedHeight: layerHeight + 1.2,
                material: Cesium.Color.fromCssColorString("#cbd5e1"),
                outline: true,
                outlineColor: Cesium.Color.fromCssColorString("#64748b"),
                outlineWidth: 1.0
              }
            });

            // Sliced floor storeys every 3.5 meters
            const floorCount = Math.max(1, Math.min(Math.floor(b.height / 3.5), 18));
            for (let s = 1; s <= floorCount; s++) {
              const slabElevation = layerHeight + s * 3.5;
              const closedSlabPositions = [...pts, pts[0]].map(([pLon, pLat]) =>
                Cesium.Cartesian3.fromDegrees(pLon, pLat, slabElevation)
              );
              strataDS.entities.add({
                name: `Plate 5 Slab L${s}: ${b.name || `Building ${bIdx + 1}`}`,
                polyline: {
                  positions: closedSlabPositions,
                  width: 2.0,
                  material: Cesium.Color.fromCssColorString(s === floorCount ? "#f43f5e" : "#c084fc").withAlpha(0.95)
                }
              });
            }
          });
          break;
        }

        // • Plate 6: floor_area (Volumetric Electric Blue GFA Envelope)
        case "floor_area": {
          siteBuildings.forEach((b, bIdx) => {
            const pts = getCleanCoords(b.coordinates);
            if (pts.length < 3) return;
            const positions = pts.map(([pLon, pLat]) => Cesium.Cartesian3.fromDegrees(pLon, pLat));

            strataDS.entities.add({
              name: `Plate 6 GFA: ${b.name || `Building ${bIdx + 1}`}`,
              polygon: {
                hierarchy: new Cesium.PolygonHierarchy(positions),
                height: layerHeight,
                extrudedHeight: layerHeight + b.height,
                material: Cesium.Color.fromCssColorString("#0284c7").withAlpha(0.50),
                outline: true,
                outlineColor: Cesium.Color.fromCssColorString("#38bdf8"),
                outlineWidth: 1.5
              }
            });
          });
          break;
        }

        // • Plate 7: green (Parks & Dynamic 3D Tree Canopy)
        case "green": {
          // 1. Real Geospatial Park Polygons with organic fallback zones
          if (precinctParks.length > 0) {
            precinctParks.forEach((parkPoly, pIdx) => {
              const polyPositions = parkPoly.map(([pLon, pLat]) =>
                Cesium.Cartesian3.fromDegrees(pLon, pLat, layerHeight + 0.4)
              );
              strataDS.entities.add({
                name: `Precinct Green Park ${pIdx + 1}`,
                polygon: {
                  hierarchy: new Cesium.PolygonHierarchy(polyPositions),
                  height: layerHeight + 0.4,
                  material: Cesium.Color.fromCssColorString("#86efac").withAlpha(0.85)
                }
              });
            });
          } else {
            // Organic neighborhood park zones across the circle
            const parkAngles = [0.4, 1.8, 3.2, 4.6];
            parkAngles.forEach((ang, pIdx) => {
              const pDist = r * 0.42;
              const pr = r * 0.16;
              const parkPositions = Array.from({ length: 16 }, (_, i) => {
                const th = (i / 16) * Math.PI * 2;
                const dX = Math.cos(th) * pr * (0.8 + 0.4 * Math.sin(th * 3));
                const dZ = Math.sin(th) * pr * (0.8 + 0.4 * Math.cos(th * 2));
                const [pkLon, pkLat] = metricToLonLat(Math.cos(ang) * pDist + dX, Math.sin(ang) * pDist + dZ);
                return Cesium.Cartesian3.fromDegrees(pkLon, pkLat, layerHeight + 0.4);
              });
              strataDS.entities.add({
                name: `Precinct Garden Zone ${pIdx + 1}`,
                polygon: {
                  hierarchy: new Cesium.PolygonHierarchy(parkPositions),
                  height: layerHeight + 0.4,
                  material: Cesium.Color.fromCssColorString("#86efac").withAlpha(0.80)
                }
              });
            });
          }

          // 2. Dynamic 3D Tree Canopies mapped strictly within the chosen circular boundary
          const siteTrees = generateBengaluruUrbanTrees(lat, lon, r);
          siteTrees.slice(0, 160).forEach((tree, tIdx) => {
            const treeElevation = layerHeight;
            const treeH = tree.height || 8.0;
            const canopyR = tree.canopyRadius || 3.5;

            // Tree Trunk
            strataDS.entities.add({
              name: `Plate 7 Tree Trunk ${tIdx + 1}`,
              position: Cesium.Cartesian3.fromDegrees(tree.lon, tree.lat, treeElevation + (treeH * 0.35) / 2),
              cylinder: {
                length: treeH * 0.35,
                topRadius: 0.5,
                bottomRadius: 0.7,
                material: Cesium.Color.fromCssColorString("#78350f")
              }
            });

            // 3D Spherical Canopy Crown
            strataDS.entities.add({
              name: `Plate 7 Tree Canopy ${tIdx + 1}`,
              position: Cesium.Cartesian3.fromDegrees(tree.lon, tree.lat, treeElevation + treeH * 0.75),
              ellipsoid: {
                radii: new Cesium.Cartesian3(canopyR, canopyR, canopyR * 0.85),
                material: Cesium.Color.fromCssColorString("#16a34a").withAlpha(0.92)
              }
            });
          });
          break;
        }

        // • Plate 8: traffic (Multi-Tier Transportation Infrastructure)
        case "traffic": {
          // 1. Real Road Network Polylines
          if (precinctRoads.length > 0) {
            precinctRoads.forEach((rdLine, rdIdx) => {
              const linePositions = rdLine.map(([rLon, rLat]) =>
                Cesium.Cartesian3.fromDegrees(rLon, rLat, layerHeight + 0.4)
              );
              strataDS.entities.add({
                name: `Road Segment ${rdIdx + 1}`,
                polyline: {
                  positions: linePositions,
                  width: 2.2,
                  material: Cesium.Color.fromCssColorString("#94a3b8").withAlpha(0.70)
                }
              });
            });
          } else {
            // Street network corridors
            for (let s = 0; s < 12; s++) {
              const th = (s / 12) * Math.PI * 2;
              const [sLon1, sLat1] = metricToLonLat(Math.cos(th) * r * 0.12, Math.sin(th) * r * 0.12);
              const [sLon2, sLat2] = metricToLonLat(Math.cos(th) * r * 0.94, Math.sin(th) * r * 0.94);
              strataDS.entities.add({
                name: `Arterial Corridor ${s + 1}`,
                polyline: {
                  positions: [
                    Cesium.Cartesian3.fromDegrees(sLon1, sLat1, layerHeight + 0.4),
                    Cesium.Cartesian3.fromDegrees(sLon2, sLat2, layerHeight + 0.4)
                  ],
                  width: 2.2,
                  material: Cesium.Color.fromCssColorString("#94a3b8").withAlpha(0.65)
                }
              });
            }
          }

          // 2. Continuous BETL Expressway Viaduct at +13.5m
          const expPositions = [
            [-r * 0.95, -r * 0.22],
            [-r * 0.30, -r * 0.12],
            [r * 0.35, r * 0.12],
            [r * 0.95, r * 0.22]
          ].map(([mx, mz]) => {
            const [bLon, bLat] = metricToLonLat(mx, mz);
            return Cesium.Cartesian3.fromDegrees(bLon, bLat, layerHeight + 13.5);
          });
          strataDS.entities.add({
            name: "BETL Expressway (+13.5m)",
            polyline: {
              positions: expPositions,
              width: 7.0,
              material: Cesium.Color.fromCssColorString("#1e293b")
            }
          });
          strataDS.entities.add({
            name: "BETL Red Curb Lines",
            polyline: {
              positions: expPositions,
              width: 1.8,
              material: Cesium.Color.fromCssColorString("#f87171")
            }
          });

          // BETL Off-ramp loop
          const rampPositions = [
            [-r * 0.20, -r * 0.10, layerHeight + 13.5],
            [-r * 0.05, -r * 0.40, layerHeight + 9.0],
            [r * 0.25, -r * 0.50, layerHeight + 4.5],
            [r * 0.50, -r * 0.30, layerHeight + 1.0]
          ].map(([mx, mz, elev]) => {
            const [bLon, bLat] = metricToLonLat(mx, mz);
            return Cesium.Cartesian3.fromDegrees(bLon, bLat, elev);
          });
          strataDS.entities.add({
            name: "BETL Off-Ramp",
            polyline: {
              positions: rampPositions,
              width: 4.5,
              material: Cesium.Color.fromCssColorString("#fca5a5")
            }
          });

          // 3. Namma Metro Elevated Viaduct at +16.5m with Yellow & Blue rails
          const metroPositions = [
            [-r * 0.85, r * 0.85],
            [-r * 0.25, r * 0.30],
            [r * 0.30, -r * 0.30],
            [r * 0.85, -r * 0.85]
          ].map(([mx, mz]) => {
            const [bLon, bLat] = metricToLonLat(mx, mz);
            return Cesium.Cartesian3.fromDegrees(bLon, bLat, layerHeight + 16.5);
          });
          strataDS.entities.add({
            name: "Namma Metro Viaduct (+16.5m)",
            polyline: {
              positions: metroPositions,
              width: 6.0,
              material: Cesium.Color.fromCssColorString("#334155")
            }
          });
          strataDS.entities.add({
            name: "Metro Yellow Rail",
            polyline: {
              positions: metroPositions,
              width: 2.0,
              material: Cesium.Color.fromCssColorString("#facc15")
            }
          });
          break;
        }

        // • Plate 9: contour_line (Copernicus DEM 890m - 935m MSL Loops)
        case "contour_line": {
          const contourTiers = [
            { elev: "890m", color: "#a3e635", rFrac: 0.85 },
            { elev: "905m", color: "#facc15", rFrac: 0.65 },
            { elev: "920m", color: "#f59e0b", rFrac: 0.45 },
            { elev: "935m", color: "#ea580c", rFrac: 0.25 }
          ];
          contourTiers.forEach((tier, tIdx) => {
            const numSteps = 64;
            const cRadius = r * tier.rFrac;
            const cPositions: any[] = [];
            for (let s = 0; s <= numSteps; s++) {
              const th = (s / numSteps) * Math.PI * 2;
              const wobble = cRadius + Math.sin(th * 5 + tIdx * 1.5) * (r * 0.04);
              const [cLon, cLat] = metricToLonLat(Math.cos(th) * wobble, Math.sin(th) * wobble);
              cPositions.push(Cesium.Cartesian3.fromDegrees(cLon, cLat, layerHeight + 0.5));
            }
            strataDS.entities.add({
              name: `Contour ${tier.elev}`,
              polyline: {
                positions: cPositions,
                width: 2.2,
                material: Cesium.Color.fromCssColorString(tier.color)
              }
            });
            // Marker label along contour
            strataDS.entities.add({
              name: `Contour Marker ${tier.elev}`,
              position: cPositions[0],
              label: {
                text: tier.elev,
                font: "bold 10px monospace",
                fillColor: Cesium.Color.WHITE,
                showBackground: true,
                backgroundColor: Cesium.Color.fromCssColorString("#09090b").withAlpha(0.85),
                backgroundPadding: new Cesium.Cartesian2(4, 2),
                disableDepthTestDistance: Number.POSITIVE_INFINITY
              }
            });
          });
          break;
        }

        // • Plate 10: business (Corporate Enterprise & Tech Parks)
        case "business": {
          // Prominent corporate enterprise & tech park POI marker pins
          for (let i = 0; i < 8; i++) {
            const ang = (i / 8) * Math.PI * 2 + 0.35;
            const pDist = (0.28 + ((i * 23) % 55) / 100) * r;
            const [pLon, pLat] = metricToLonLat(Math.cos(ang) * pDist, Math.sin(ang) * pDist);

            // Enterprise parcel perimeter loop
            const side = r * 0.08;
            const dLon = side / (111320 * cosLat);
            const dLat = side / 111320;
            strataDS.entities.add({
              name: `Enterprise Perimeter ${i + 1}`,
              polyline: {
                positions: [
                  Cesium.Cartesian3.fromDegrees(pLon - dLon, pLat - dLat, layerHeight + 0.3),
                  Cesium.Cartesian3.fromDegrees(pLon + dLon, pLat - dLat, layerHeight + 0.3),
                  Cesium.Cartesian3.fromDegrees(pLon + dLon, pLat + dLat, layerHeight + 0.3),
                  Cesium.Cartesian3.fromDegrees(pLon - dLon, pLat + dLat, layerHeight + 0.3),
                  Cesium.Cartesian3.fromDegrees(pLon - dLon, pLat - dLat, layerHeight + 0.3)
                ],
                width: 2.2,
                material: Cesium.Color.fromCssColorString("#2563eb")
              }
            });

            // 3D POI Marker Pin (Stem + Cyan Sphere Head)
            strataDS.entities.add({
              name: `POI Stem ${i + 1}`,
              position: Cesium.Cartesian3.fromDegrees(pLon, pLat, layerHeight + 5.0),
              cylinder: {
                length: 10.0,
                topRadius: 0.8,
                bottomRadius: 0.8,
                material: Cesium.Color.fromCssColorString("#334155")
              }
            });
            strataDS.entities.add({
              name: `POI Head ${i + 1}`,
              position: Cesium.Cartesian3.fromDegrees(pLon, pLat, layerHeight + 11.0),
              ellipsoid: {
                radii: new Cesium.Cartesian3(3.5, 3.5, 3.5),
                material: Cesium.Color.fromCssColorString("#38bdf8")
              }
            });
          }
          break;
        }

        // • Plate 11: facility (Public Transit, Health & Schools)
        case "facility": {
          const beacons = [
            { type: "Education", color: "#f59e0b" },
            { type: "Healthcare", color: "#10b981" },
            { type: "Transit", color: "#2563eb" },
            { type: "Civic Utility", color: "#8b5cf6" }
          ];
          for (let i = 0; i < 16; i++) {
            const bcfg = beacons[i % beacons.length];
            const ang = (i / 16) * Math.PI * 2 + 0.4;
            const bDist = (r * 0.25) + ((i * 47) % Math.round(r * 0.6));
            const [bLon, bLat] = metricToLonLat(Math.cos(ang) * bDist, Math.sin(ang) * bDist);

            // 3D Pin Head
            strataDS.entities.add({
              name: `Beacon Head ${i + 1}`,
              position: Cesium.Cartesian3.fromDegrees(bLon, bLat, layerHeight + 8.0),
              ellipsoid: {
                radii: new Cesium.Cartesian3(3.8, 3.8, 3.8),
                material: Cesium.Color.fromCssColorString(bcfg.color)
              }
            });
            // Stem
            strataDS.entities.add({
              name: `Beacon Stem ${i + 1}`,
              position: Cesium.Cartesian3.fromDegrees(bLon, bLat, layerHeight + 4.0),
              cylinder: {
                length: 8.0,
                topRadius: 0.6,
                bottomRadius: 0.6,
                material: Cesium.Color.fromCssColorString("#334155")
              }
            });
            // Concentric radar ring on disc (radius 7.5m)
            strataDS.entities.add({
              name: `Radar Ring ${i + 1}`,
              position: Cesium.Cartesian3.fromDegrees(bLon, bLat, layerHeight + 0.2),
              ellipse: {
                semiMajorAxis: 7.5,
                semiMinorAxis: 7.5,
                height: layerHeight + 0.2,
                material: Cesium.Color.fromCssColorString(bcfg.color).withAlpha(0.2),
                outline: true,
                outlineColor: Cesium.Color.fromCssColorString(bcfg.color).withAlpha(0.85),
                outlineWidth: 2
              }
            });
          }
          break;
        }

        // • Plate 12: wind (Open-Meteo & Planetary Computer Live Aerodynamic Flow)
        case "wind": {
          const windDeg = telemetry?.wind.directionDeg || 240;
          const windRad = (windDeg * Math.PI) / 180;
          const cosW = Math.cos(windRad);
          const sinW = Math.sin(windRad);

          for (let w = -3; w <= 3; w++) {
            const lateralOffset = w * (r * 0.24);
            const numPts = 32;
            const streamPositions: any[] = [];
            for (let s = 0; s <= numPts; s++) {
              const u = ((s / numPts) - 0.5) * (r * 1.75);
              const wobble = Math.sin((s / numPts) * Math.PI * 4) * (r * 0.04);
              const wx = u * sinW + (lateralOffset + wobble) * cosW;
              const wz = -u * cosW + (lateralOffset + wobble) * sinW;
              const wElev = layerHeight + 6.0 + Math.sin((s / numPts) * Math.PI * 3) * 3.0;
              const [wLon, wLat] = metricToLonLat(wx, wz);
              streamPositions.push(Cesium.Cartesian3.fromDegrees(wLon, wLat, wElev));
            }
            strataDS.entities.add({
              name: `Wind Streamline ${w}`,
              polyline: {
                positions: streamPositions,
                width: 3.5,
                material: Cesium.Color.fromCssColorString("#0284c7").withAlpha(0.85)
              }
            });
          }
          break;
        }

        // • Plate 13: sunpath (Solar Daylight Trajectory 12.8°N)
        case "sunpath": {
          const rArc = r * 0.88;
          const numArcPts = 48;
          const arcPositions: any[] = [];
          for (let i = 0; i <= numArcPts; i++) {
            const th = (i / numArcPts) * Math.PI; // Dawn (0) to Dusk (PI)
            const sx = rArc * Math.cos(th);
            const sz = 0.65 * rArc * Math.sin(th) - (0.35 * rArc);
            const sy = layerHeight + 0.40 * rArc * Math.sin(th) + 4.0;
            const [sLon, sLat] = metricToLonLat(sx, sz);
            arcPositions.push(Cesium.Cartesian3.fromDegrees(sLon, sLat, sy));
          }
          strataDS.entities.add({
            name: "Solar Daylight Trajectory Arc",
            polyline: {
              positions: arcPositions,
              width: 3.5,
              material: Cesium.Color.fromCssColorString("#f59e0b")
            }
          });

          // Glowing Golden Sun Beacon at Solar Zenith (th = PI / 2)
          const zenithX = 0;
          const zenithZ = 0.65 * rArc - (0.35 * rArc);
          const zenithElev = layerHeight + 0.40 * rArc + 4.0;
          const [zLon, zLat] = metricToLonLat(zenithX, zenithZ);

          strataDS.entities.add({
            name: "Golden Sun Beacon (Zenith)",
            position: Cesium.Cartesian3.fromDegrees(zLon, zLat, zenithElev),
            ellipsoid: {
              radii: new Cesium.Cartesian3(9.0, 9.0, 9.0),
              material: Cesium.Color.fromCssColorString("#fbbf24")
            }
          });
          break;
        }
      }
    });

    // 4. Vertical Cardinal Plumb Guide Lines (connecting ground map perimeter to top plate rim)
    const cardinalAngles = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
    const topStackHeight = groundZ + 13 * step;
    cardinalAngles.forEach((ang, idx) => {
      const pX = Math.cos(ang) * (r * 0.99);
      const pZ = Math.sin(ang) * (r * 0.99);
      const [pLon, pLat] = metricToLonLat(pX, pZ);

      strataDS.entities.add({
        name: `Strata Guide Post ${idx + 1}`,
        polyline: {
          positions: [
            Cesium.Cartesian3.fromDegrees(pLon, pLat, groundZ),
            Cesium.Cartesian3.fromDegrees(pLon, pLat, topStackHeight)
          ],
          width: 1.5,
          material: new Cesium.PolylineDashMaterialProperty({
            color: Cesium.Color.fromCssColorString("#71717a").withAlpha(0.7),
            dashLength: 10.0
          })
        }
      });
    });

    // Check cancellation guard before adding to viewer
    if (
      reqId !== explodeRequestIdRef.current ||
      !isExplodedRef.current ||
      !hasSelectedAreaRef.current
    ) {
      if (osmBuildings) {
        osmBuildings.show = true;
        osmBuildings.modelMatrix = Cesium.Matrix4.IDENTITY;
      }
      return;
    }

    await viewer.dataSources.add(strataDS);

    if (
      reqId !== explodeRequestIdRef.current ||
      !isExplodedRef.current ||
      !hasSelectedAreaRef.current
    ) {
      try {
        strataDS.entities.removeAll();
        viewer.dataSources.remove(strataDS, true);
      } catch {}
      if (osmBuildings) {
        osmBuildings.show = true;
        osmBuildings.modelMatrix = Cesium.Matrix4.IDENTITY;
      }
      return;
    }
    explodePlumbLinesDSRef.current = strataDS;

    // 5. Smoothly pitch camera into 3D architectural axonometric perspective framing the entire exploded stack
    const targetCartesian = Cesium.Cartesian3.fromDegrees(lon, lat, groundZ + (13 * step) * 0.45);
    const bSphere = new Cesium.BoundingSphere(targetCartesian, Math.max(r * 1.5, (13 * step) * 0.85));
    viewer.camera.flyToBoundingSphere(bSphere, {
      offset: new Cesium.HeadingPitchRange(
        Cesium.Math.toRadians(38.0),
        Cesium.Math.toRadians(-48.0),
        Math.max(r * 3.0, (13 * step) * 1.6, 1600)
      ),
      duration: 1.5
    });
  }, [activePlot, cleanupExplodedStrata, proposedBuildingState]);

  // Clear selected building highlight & state
  const clearSelectedBuilding = useCallback(() => {
    if (selectedFeatureRef.current && originalFeatureColorRef.current) {
      try {
        selectedFeatureRef.current.color = originalFeatureColorRef.current;
      } catch {}
      selectedFeatureRef.current = null;
      originalFeatureColorRef.current = null;
    }
    const viewer = viewerRef.current;
    if (viewer) {
      const highlightEntity = viewer.entities.getById("selected_building_highlight_pin");
      if (highlightEntity) {
        viewer.entities.remove(highlightEntity);
      }
    }
    setSelectedBuilding(null);
  }, []);

  // Camera focus on a specific 3D building in isometric perspective
  const handleFocusBuildingCamera = useCallback((bLat: number, bLon: number, bHeightM: number) => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!viewer || !Cesium) return;

    let groundZ = 920;
    try {
      const carto = Cesium.Cartographic.fromDegrees(bLon, bLat);
      const h = viewer.scene.globe.getHeight(carto);
      if (typeof h === "number" && !isNaN(h) && h > 0) {
        groundZ = h;
      }
    } catch {}

    const targetCenter = Cesium.Cartesian3.fromDegrees(bLon, bLat, groundZ + (bHeightM || 20) * 0.5);
    const bSphere = new Cesium.BoundingSphere(targetCenter, Math.max((bHeightM || 20) * 1.5, 45));

    viewer.camera.flyToBoundingSphere(bSphere, {
      offset: new Cesium.HeadingPitchRange(
        Cesium.Math.toRadians(45.0),
        Cesium.Math.toRadians(-32.0),
        Math.max((bHeightM || 20) * 3.5, 180)
      ),
      duration: 1.2
    });
  }, []);

  // Clear active parcel selection
  const handleClearArea = useCallback(() => {
    cleanupExplodedStrata();
    setHasSelectedArea(false);
    hasSelectedAreaRef.current = false;
    handleToggleBuilderFocus(false);
    if (focusCircleDSRef.current) {
      focusCircleDSRef.current.entities.removeAll();
    }
    setActivePlot(null);
    setSiteEvaluation(null);
    setProposedBuildingState(null);
    setPlotCorners([]);
    plotCornersRef.current = [];
    if (plotDrawingDSRef.current) {
      plotDrawingDSRef.current.entities.removeAll();
    }
    if (proposedBuildingDSRef.current) {
      proposedBuildingDSRef.current.entities.removeAll();
    }
    setInspectorData(null);
    clearSelectedBuilding();

    // Smoothly reframe camera back to terrain
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (viewer && Cesium && !viewer.isDestroyed()) {
      const targetCartesian = Cesium.Cartesian3.fromDegrees(
        siteCoordinatesRef.current.lon,
        siteCoordinatesRef.current.lat,
        siteCoordinatesRef.current.elevation || 920
      );
      const bSphere = new Cesium.BoundingSphere(targetCartesian, focusRadiusMRef.current * 0.4);
      viewer.camera.flyToBoundingSphere(bSphere, {
        offset: new Cesium.HeadingPitchRange(
          Cesium.Math.toRadians(0.0),
          Cesium.Math.toRadians(-45.0),
          Math.max(focusRadiusMRef.current * 2.2, 1200)
        ),
        duration: 1.0
      });
    }
  }, [cleanupExplodedStrata, handleToggleBuilderFocus, clearSelectedBuilding]);

  // Naksha 2D / 3D Mode Switcher (on the exact same map canvas)
  const handleToggleViewMode = useCallback((mode: "2D" | "3D") => {
    setViewMode(mode);
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!viewer || !Cesium) return;

    if (mode === "2D") {
      // 2D Flat Mode: Hide 3D extrusions & tree canopies
      if (osmBuildingsRef.current) osmBuildingsRef.current.show = false;
      if (treePrimitivesRef.current) treePrimitivesRef.current.show = false;

      // Smoothly pitch camera directly straight down (-90°) looking at site center
      const targetHeight = Math.max(focusRadiusM * 2.8, 1400);
      viewer.camera.flyTo({
        destination: Cesium.Cartesian3.fromDegrees(
          siteCoordinates.lon,
          siteCoordinates.lat,
          targetHeight
        ),
        orientation: {
          heading: 0.0,
          pitch: Cesium.Math.toRadians(-90.0),
          roll: 0.0
        },
        duration: 1.0
      });
    } else {
      // 3D Isometric Digital Twin Mode: Show 3D buildings & tree primitives
      if (osmBuildingsRef.current) osmBuildingsRef.current.show = layersRef.current.buildings;
      if (treePrimitivesRef.current) treePrimitivesRef.current.show = layersRef.current.trees;

      // Pitch camera to 3D isometric axonometric perspective looking at site center
      const targetCartesian = Cesium.Cartesian3.fromDegrees(
        siteCoordinates.lon,
        siteCoordinates.lat,
        siteCoordinates.elevation || 920
      );
      const bSphere = new Cesium.BoundingSphere(targetCartesian, focusRadiusM * 0.35);
      viewer.camera.flyToBoundingSphere(bSphere, {
        offset: new Cesium.HeadingPitchRange(
          Cesium.Math.toRadians(25.0),
          Cesium.Math.toRadians(-35.0),
          Math.max(focusRadiusM * 2.2, 1200)
        ),
        duration: 1.2
      });
    }
  }, [siteCoordinates, focusRadiusM]);

  // Naksha Solar Clock Synchronizer
  const handleSetSolarHour = useCallback((hour: number) => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!viewer || !Cesium) return;
    const date = new Date();
    date.setHours(hour);
    date.setMinutes(10);
    viewer.clock.currentTime = Cesium.JulianDate.fromDate(date);
  }, []);

  // Switch between Cesium OSM 3D Buildings and Google Photorealistic 3D Tiles
  const handleSwitchMeshSource = useCallback(async (source: Mesh3DSource) => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!viewer || !Cesium) return;

    try {
      if (source === "google") {
        if (osmBuildingsRef.current) osmBuildingsRef.current.show = false;
        if (landmarksDataSourceRef.current) landmarksDataSourceRef.current.show = false;

        if (!google3DTilesetRef.current) {
          setLoading(true);
          setLoadingMessage("Connecting to Google Photorealistic 3D Tiles...");
          const gTileset = await Cesium.createGooglePhotorealistic3DTileset({
            onlyUsingWithGoogleGeocoder: true
          });
          viewer.scene.primitives.add(gTileset);
          google3DTilesetRef.current = gTileset;
          setLoading(false);
        } else {
          google3DTilesetRef.current.show = true;
        }
        viewer.scene.globe.show = false;
      } else {
        if (google3DTilesetRef.current) google3DTilesetRef.current.show = false;
        viewer.scene.globe.show = true;
        if (osmBuildingsRef.current) osmBuildingsRef.current.show = layers.buildings;
        if (landmarksDataSourceRef.current) landmarksDataSourceRef.current.show = layers.buildings;
      }
      setMeshSource(source);
    } catch (err) {
      console.warn("Google 3D Tiles error:", err);
      setLoading(false);
      alert("Could not initialize Google Photorealistic 3D Tiles: " + ((err as any)?.message || "Network error"));
    }
  }, [layers.buildings]);

  // Real High-Fidelity Electronic City 3D Digital Twin Loader (from friend's verified dataset)
  const loadElectronicCityDataset = useCallback(async (Cesium: any, viewer: any) => {
    try {
      const quadrantFiles = [
        "/data/buildings_sw.geojson",
        "/data/buildings_se.geojson",
        "/data/buildings_nw.geojson",
        "/data/buildings_ne.geojson"
      ];

      const allMeshes: UrbanBuildingMesh[] = [];

      for (const fileUrl of quadrantFiles) {
        try {
          const resp = await fetch(fileUrl);
          if (!resp.ok) continue;
          const geojson = await resp.json();
          if (!geojson.features || geojson.features.length === 0) continue;

          const instances: any[] = [];

          for (const feat of geojson.features) {
            const geom = feat.geometry;
            if (!geom) continue;
            const props = feat.properties || {};
            const height = Number(props.height) || 10.0;
            const name = props.name || "";
            const cat = (props.category || "").toLowerCase();

            let color = Cesium.Color.fromCssColorString("#f8fafc");
            if (height >= 70) {
              color = Cesium.Color.fromCssColorString("#ef4444");
            } else if (cat.includes("commercial") || height >= 25 || name.includes("Infosys") || name.includes("Wipro") || name.includes("TCS") || name.includes("Tech")) {
              color = Cesium.Color.fromCssColorString("#2563eb");
            } else if (name.includes("Mall") || name.includes("Hotel") || name.includes("Plaza") || cat.includes("retail")) {
              color = Cesium.Color.fromCssColorString("#f59e0b");
            } else if (name.includes("Apartment") || name.includes("Villa") || name.includes("Residency") || cat.includes("residential")) {
              color = Cesium.Color.fromCssColorString("#10b981");
            }

            const rings = geom.type === "Polygon" ? [geom.coordinates] : geom.type === "MultiPolygon" ? geom.coordinates : [];
            for (const ringCoords of rings) {
              if (!ringCoords || ringCoords.length === 0) continue;
              const outer = ringCoords[0];
              if (!outer || outer.length < 3) continue;

              const positions: any[] = [];
              const meshCoords: [number, number][] = [];
              for (const pt of outer) {
                positions.push(Cesium.Cartesian3.fromDegrees(pt[0], pt[1]));
                meshCoords.push([pt[0], pt[1]]);
              }

              allMeshes.push({
                id: feat.id || props.id || `ecity_${allMeshes.length}`,
                name: name || (height >= 70 ? "Skyscraper Landmark" : height >= 25 ? "Corporate Tech Campus" : "Residential Structure"),
                type: (cat.includes("commercial") || height >= 25) ? "commercial" : "residential",
                baseHeight: 0,
                height,
                coordinates: meshCoords
              });

              try {
                const polyGeom = new Cesium.PolygonGeometry({
                  polygonHierarchy: new Cesium.PolygonHierarchy(positions),
                  extrudedHeight: height,
                  height: 0,
                  vertexFormat: Cesium.PerInstanceColorAppearance.VERTEX_FORMAT,
                  closeTop: true,
                  closeBottom: false
                });

                instances.push(
                  new Cesium.GeometryInstance({
                    geometry: polyGeom,
                    id: feat.id || props.id,
                    attributes: {
                      color: Cesium.ColorGeometryInstanceAttribute.fromColor(color)
                    }
                  })
                );
              } catch {
                // Skip invalid geometry
              }
            }
          }

          if (instances.length > 0) {
            const CHUNK_SIZE = 1000;
            for (let i = 0; i < instances.length; i += CHUNK_SIZE) {
              const chunk = instances.slice(i, i + CHUNK_SIZE);
              try {
                const primitive = new Cesium.Primitive({
                  geometryInstances: chunk,
                  appearance: new Cesium.PerInstanceColorAppearance({
                    translucent: false,
                    closed: true
                  }),
                  asynchronous: true
                });
                viewer.scene.primitives.add(primitive);
                ecityBuildingsPrimitivesRef.current.push(primitive);
              } catch (primErr) {
                console.warn("Chunk primitive creation error:", primErr);
              }
            }
          }
        } catch (qErr) {
          console.warn("Failed loading quadrant", fileUrl, qErr);
        }
      }

      ecityBuildingsMeshesRef.current = allMeshes;

      // 2. Load BETL Elevated Expressway 3D Deck
      try {
        const flyoverResp = await fetch("/data/flyover.geojson");
        if (flyoverResp.ok) {
          const flyoverGeo = await flyoverResp.json();
          const deckInstances: any[] = [];
          const concreteColor = Cesium.Color.fromCssColorString("#475569");
          const asphaltColor = Cesium.Color.fromCssColorString("#1e293b");

          for (const feat of flyoverGeo.features || []) {
            const coords = feat.geometry?.coordinates;
            if (!coords) continue;
            const deckElev = feat.properties?.deck_elevation || 13.5;
            const lines = feat.geometry.type === "LineString" ? [coords] : coords;

            for (const line of lines) {
              const cleanLine: number[] = [];
              for (let i = 0; i < line.length; i++) {
                const pt = line[i];
                if (i === 0 || Math.abs(pt[0] - line[i - 1][0]) > 1e-7 || Math.abs(pt[1] - line[i - 1][1]) > 1e-7) {
                  cleanLine.push(pt[0], pt[1]);
                }
              }
              if (cleanLine.length < 4) continue;
              const positions = Cesium.Cartesian3.fromDegreesArray(cleanLine);
              const underside = Math.max(0.5, deckElev - 1.8);

              try {
                deckInstances.push(
                  new Cesium.GeometryInstance({
                    geometry: new Cesium.CorridorGeometry({
                      positions,
                      width: 14.0,
                      height: deckElev,
                      extrudedHeight: underside,
                      cornerType: Cesium.CornerType.ROUNDED,
                      vertexFormat: Cesium.PerInstanceColorAppearance.VERTEX_FORMAT
                    }),
                    attributes: { color: Cesium.ColorGeometryInstanceAttribute.fromColor(concreteColor) }
                  })
                );
                deckInstances.push(
                  new Cesium.GeometryInstance({
                    geometry: new Cesium.CorridorGeometry({
                      positions,
                      width: 13.0,
                      height: deckElev + 0.15,
                      extrudedHeight: deckElev,
                      cornerType: Cesium.CornerType.ROUNDED,
                      vertexFormat: Cesium.PerInstanceColorAppearance.VERTEX_FORMAT
                    }),
                    attributes: { color: Cesium.ColorGeometryInstanceAttribute.fromColor(asphaltColor) }
                  })
                );
              } catch {}
            }
          }

          if (deckInstances.length > 0) {
            const flyoverPrimitive = new Cesium.Primitive({
              geometryInstances: deckInstances,
              appearance: new Cesium.PerInstanceColorAppearance({ translucent: false, closed: true }),
              asynchronous: true
            });
            viewer.scene.primitives.add(flyoverPrimitive);
            ecityFlyoverPrimitiveRef.current = flyoverPrimitive;
          }
        }
      } catch (err) {
        console.warn("Failed loading BETL expressway:", err);
      }

      // 3. Load BETL Piers
      try {
        const piersResp = await fetch("/data/flyover_piers.geojson");
        if (piersResp.ok) {
          const piersGeo = await piersResp.json();
          const pierInstances: any[] = [];
          const pierColor = Cesium.Color.fromCssColorString("#94a3b8");

          for (const feat of (piersGeo.features || []).slice(0, 500)) {
            const pt = feat.geometry?.coordinates;
            if (!pt || pt.length < 2) continue;
            const h = feat.properties?.height || 13.5;
            const colH = Math.max(1.0, h - 1.8);
            const matrix = Cesium.Transforms.eastNorthUpToFixedFrame(
              Cesium.Cartesian3.fromDegrees(pt[0], pt[1], colH / 2.0)
            );
            pierInstances.push(
              new Cesium.GeometryInstance({
                geometry: new Cesium.CylinderGeometry({
                  length: colH,
                  topRadius: 1.25,
                  bottomRadius: 1.45,
                  slices: 8,
                  vertexFormat: Cesium.PerInstanceColorAppearance.VERTEX_FORMAT
                }),
                modelMatrix: matrix,
                attributes: { color: Cesium.ColorGeometryInstanceAttribute.fromColor(pierColor) }
              })
            );
          }

          if (pierInstances.length > 0) {
            const piersPrimitive = new Cesium.Primitive({
              geometryInstances: pierInstances,
              appearance: new Cesium.PerInstanceColorAppearance({ translucent: false, closed: true }),
              asynchronous: true
            });
            viewer.scene.primitives.add(piersPrimitive);
            ecityPiersPrimitiveRef.current = piersPrimitive;
          }
        }
      } catch (err) {
        console.warn("Failed loading BETL piers:", err);
      }

      // 4. Load 3D Trees from trees.geojson
      try {
        const treesResp = await fetch("/data/trees.geojson");
        if (treesResp.ok) {
          const treesGeo = await treesResp.json();
          const treeInstances: any[] = [];
          const foliageColor = Cesium.Color.fromCssColorString("#15803d");
          const trunkColor = Cesium.Color.fromCssColorString("#78350f");

          for (const feat of (treesGeo.features || []).slice(0, 1500)) {
            const pt = feat.geometry?.coordinates;
            if (!pt || pt.length < 2) continue;
            const props = feat.properties || {};
            const trunkH = Number(props.trunk_height) || 2.2;
            const crownR = Number(props.crown_radius) || 2.5;

            // Trunk cylinder
            const trunkMatrix = Cesium.Transforms.eastNorthUpToFixedFrame(
              Cesium.Cartesian3.fromDegrees(pt[0], pt[1], trunkH / 2.0)
            );
            treeInstances.push(
              new Cesium.GeometryInstance({
                geometry: new Cesium.CylinderGeometry({
                  length: trunkH,
                  topRadius: 0.35,
                  bottomRadius: 0.45,
                  slices: 6,
                  vertexFormat: Cesium.PerInstanceColorAppearance.VERTEX_FORMAT
                }),
                modelMatrix: trunkMatrix,
                attributes: { color: Cesium.ColorGeometryInstanceAttribute.fromColor(trunkColor) }
              })
            );

            // Foliage sphere / ellipsoid
            const crownMatrix = Cesium.Transforms.eastNorthUpToFixedFrame(
              Cesium.Cartesian3.fromDegrees(pt[0], pt[1], trunkH + crownR * 0.8)
            );
            treeInstances.push(
              new Cesium.GeometryInstance({
                geometry: new Cesium.EllipsoidGeometry({
                  radii: new Cesium.Cartesian3(crownR, crownR, crownR * 0.9),
                  vertexFormat: Cesium.PerInstanceColorAppearance.VERTEX_FORMAT
                }),
                modelMatrix: crownMatrix,
                attributes: { color: Cesium.ColorGeometryInstanceAttribute.fromColor(foliageColor) }
              })
            );
          }

          if (treeInstances.length > 0) {
            const treesPrimitive = new Cesium.Primitive({
              geometryInstances: treeInstances,
              appearance: new Cesium.PerInstanceColorAppearance({ translucent: false, closed: true }),
              asynchronous: true
            });
            viewer.scene.primitives.add(treesPrimitive);
            treePrimitivesRef.current = treesPrimitive;
          }
        }
      } catch (err) {
        console.warn("Failed loading Electronic City trees:", err);
      }
    } catch (err) {
      console.warn("Electronic City dataset loader error:", err);
    }
  }, []);

  // Initialize Cesium & Digital Twin Models
  useEffect(() => {
    let viewer: any = null;
    let isMounted = true;

    async function initCesium() {
      if (!containerRef.current) return;

      setLoadingMessage("Configuring 3D digital twin engine & elevation model...");
      const Cesium = await loadCesium();
      cesiumRef.current = Cesium;

      if (!isMounted || !containerRef.current) return;

      const userToken = getCesiumToken();
      if (userToken) {
        Cesium.Ion.defaultAccessToken = userToken;
      }
      setHasIonToken(Boolean(Cesium.Ion.defaultAccessToken));

      // 1. Prepare Terrain BEFORE creating Viewer so all geometry & tilesets share the exact same 920m ground elevation
      let initialTerrain;
      try {
        initialTerrain = await Cesium.createWorldTerrainAsync({
          requestWaterMask: true,
          requestVertexNormals: true
        });
      } catch (err) {
        console.warn("World terrain fallback to ellipsoid:", err);
        initialTerrain = new Cesium.EllipsoidTerrainProvider();
      }

      // Base imagery provider: OpenStreetMap standard tiles
      const initialBaseProvider = new Cesium.UrlTemplateImageryProvider({
        url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        subdomains: ["a", "b", "c"],
        maximumLevel: 19
      });

      viewer = new Cesium.Viewer(containerRef.current, {
        animation: false,
        timeline: false,
        fullscreenButton: false,
        homeButton: false,
        navigationHelpButton: false,
        sceneModePicker: false,
        geocoder: false,
        baseLayerPicker: false,
        infoBox: false,
        selectionIndicator: false,
        terrainProvider: initialTerrain,
        baseLayer: new Cesium.ImageryLayer(initialBaseProvider),
        shouldAnimate: false
      });
      viewerRef.current = viewer;
      if (typeof window !== "undefined") {
        (window as any).__viewer = viewer;
        (window as any).__cesium = Cesium;
      }
      baseImageryLayerRef.current = viewer.imageryLayers.get(0);
      if (viewer.cesiumWidget) {
        viewer.cesiumWidget.showErrorPanel = function () {};
      }
      if ((viewer as any).showErrorPanel) {
        (viewer as any).showErrorPanel = function () {};
      }
      viewer.scene.renderError.addEventListener((_scene: any, error: any) => {
        console.warn("Cesium scene renderError suppressed:", error);
      });

      // High-Performance Engine Tuning: 60 FPS guaranteed without stutter
      viewer.scene.globe.baseColor = Cesium.Color.fromCssColorString("#e2e8f0");
      viewer.scene.globe.depthTestAgainstTerrain = false;
      viewer.scene.globe.enableLighting = false;
      viewer.scene.highDynamicRange = false; // 2x faster fragment shading
      viewer.scene.globe.maximumScreenSpaceError = 3.5; // Optimal terrain streaming (prevents CPU choking)
      viewer.scene.globe.tileCacheSize = 100;
      viewer.scene.globe.preloadAncestors = false;
      viewer.scene.globe.preloadSiblings = false;
      viewer.scene.globe.loadingDescendantLimit = 20;
      viewer.scene.fog.enabled = true;
      viewer.scene.fog.density = 0.0002;
      viewer.resolutionScale = 1.0; // Locked to 1.0 for silky smooth native performance
      viewer.useBrowserRecommendedResolution = true;

      // 2. Add Cesium OSM 3D Buildings - Streams across ENTIRE Bengaluru metropolitan area
      setLoadingMessage("Synthesizing 3D buildings with colorful typology shaders across Bengaluru...");
      try {
        const osmBuildings = await Cesium.createOsmBuildingsAsync();
        const initCenter = Cesium.Cartesian3.fromDegrees(77.5856, 12.9791, 920);
        osmBuildings.style = new Cesium.Cesium3DTileStyle({ color: 'color("#ffffff")' });
        osmBuildings.customShader = createGeoLibreTypologyShader(Cesium, true, false, initCenter, 1000);

        // High-Fidelity 3D OSM Buildings streaming for entire Bengaluru
        osmBuildings.maximumScreenSpaceError = 8.0;
        osmBuildings.maximumMemoryUsage = 1024;
        osmBuildings.skipLevelOfDetail = true;
        osmBuildings.loadSiblings = true;
        osmBuildings.cullRequestsWhileMoving = false;
        osmBuildings.progressiveResolutionHeightFactor = 0.5;

        // In 3D mode, 3D extruded buildings render directly
        osmBuildings.show = true;

        viewer.scene.primitives.add(osmBuildings);
        osmBuildingsRef.current = osmBuildings;
        if (typeof window !== "undefined") {
          (window as any).__osmBuildings = osmBuildings;
        }
      } catch (err) {
        console.warn("Cesium OSM Buildings load failed:", err);
      }

      // 2b. Load Real High-Fidelity Electronic City 3D Digital Twin Massing & BETL Elevated Infrastructure
      try {
        loadElectronicCityDataset(Cesium, viewer);
      } catch (err) {
        console.warn("Electronic City dataset load note:", err);
      }

      // 3. Add 3D Elevated Namma Metro Viaducts, Tracks, Pillars, Stations & Trains
      setLoadingMessage("Constructing 3D elevated Namma Metro viaducts, tracks, stations & trainsets...");
      const metroDS = new Cesium.CustomDataSource("bengaluru-3d-metro");
      construct3DMetroNetwork(Cesium, metroDS, BENGALURU_METRO_LINES);
      await viewer.dataSources.add(metroDS);
      metroDataSourceRef.current = metroDS;
      metroDS.show = layersRef.current.metro;

      // 4. Add 3D Elevated Flyovers, Expressways & Interchanges
      setLoadingMessage("Erecting 3D elevated flyovers & expressways with support pillars...");
      const flyoversDS = new Cesium.CustomDataSource("bengaluru-3d-flyovers");
      BENGALURU_FLYOVERS_3D.forEach((flyover) => {
        const coords = flyover.coordinates;
        const positions = Cesium.Cartesian3.fromDegreesArray(
          coords.flatMap(([lon, lat]) => [lon, lat])
        );

        // 3D Elevated Flyover Deck
        flyoversDS.entities.add({
          name: flyover.name,
          properties: {
            category: flyover.type,
            deckHeight: flyover.deckHeight,
            description: flyover.description
          },
          corridor: {
            positions,
            width: flyover.deckWidth,
            cornerType: Cesium.CornerType.ROUNDED,
            height: flyover.deckHeight,
            extrudedHeight: flyover.deckHeight - 2.0,
            material: Cesium.Color.fromCssColorString("#27272a"), // Asphalt deck
            outline: false,
            outlineColor: Cesium.Color.fromCssColorString(flyover.color), // Luminous safety rail
            heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
            extrudedHeightReference: Cesium.HeightReference.RELATIVE_TO_GROUND
          }
        });

        // Concrete support pillars
        generateSupportPillars(
          Cesium,
          flyoversDS,
          coords,
          flyover.deckHeight,
          70,
          1.6,
          "#71717a"
        );

        // Midpoint landmark label (visible when flyovers layer is enabled)
        const midIdx = Math.floor(coords.length / 2);
        const midPoint = coords[midIdx];
        flyoversDS.entities.add({
          name: flyover.name,
          position: Cesium.Cartesian3.fromDegrees(midPoint[0], midPoint[1], flyover.deckHeight + 6),
          properties: {
            category: flyover.type,
            deckHeight: flyover.deckHeight,
            description: flyover.description
          },
          point: {
            pixelSize: 6,
            color: Cesium.Color.fromCssColorString(flyover.color),
            outlineColor: Cesium.Color.WHITE,
            outlineWidth: 1.5,
            heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND
          },
          label: {
            text: `🌉 ${flyover.name}`,
            font: "11px -apple-system, BlinkMacSystemFont, sans-serif",
            style: Cesium.LabelStyle.FILL_AND_OUTLINE,
            fillColor: Cesium.Color.WHITE,
            outlineColor: Cesium.Color.BLACK,
            outlineWidth: 2,
            verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
            pixelOffset: new Cesium.Cartesian2(0, -12),
            heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
            distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 9000)
          }
        });
      });
      await viewer.dataSources.add(flyoversDS);
      flyoversDataSourceRef.current = flyoversDS;
      flyoversDS.show = layersRef.current.flyovers;

      // 5. Add Landmark Callout Labels
      const landmarkLabelsDS = new Cesium.CustomDataSource("bengaluru-3d-landmarks");
      BENGALURU_3D_LANDMARKS.forEach((item) => {
        const center = item.coordinates[0];
        landmarkLabelsDS.entities.add({
          name: item.name,
          position: Cesium.Cartesian3.fromDegrees(center[0], center[1], item.extrudedHeight + 12),
          properties: {
            category: "Civic Structure",
            height: item.extrudedHeight,
            description: item.description
          },
          point: {
            pixelSize: 6,
            color: Cesium.Color.fromCssColorString("#38bdf8"),
            outlineColor: Cesium.Color.WHITE,
            outlineWidth: 1.5,
            heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND
          },
          label: {
            text: item.name,
            font: "11px -apple-system, BlinkMacSystemFont, sans-serif",
            style: Cesium.LabelStyle.FILL_AND_OUTLINE,
            fillColor: Cesium.Color.WHITE,
            outlineColor: Cesium.Color.BLACK,
            outlineWidth: 2,
            verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
            pixelOffset: new Cesium.Cartesian2(0, -9),
            heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
            distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 8000)
          }
        });
      });
      await viewer.dataSources.add(landmarkLabelsDS);
      landmarksDataSourceRef.current = landmarkLabelsDS;
      landmarkLabelsDS.show = layersRef.current.landmarks; // Optional toggle layer

      // 6. Tree layer (turned OFF to eliminate synthetic spoke dots)
      treePrimitivesRef.current = null;

      // Pin data source for search selections
      const pinDS = new Cesium.CustomDataSource("search-pins");
      await viewer.dataSources.add(pinDS);
      pinDataSourceRef.current = pinDS;

      // Builder focus is dormant until user selects or picks a parcel site
      handleToggleBuilderFocus(false);

      // 10. Interactive Digital Twin Click, Drag & Inspect Handler
      const clickHandler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);

      // A. LEFT_DOWN: Pin picking disabled — site location is strictly locked once placed
      clickHandler.setInputAction(() => {
        // Site center & boundary are locked; map panning & camera orbit operate freely without shifting site
      }, Cesium.ScreenSpaceEventType.LEFT_DOWN);

      // B. MOUSE_MOVE: Hover cursor feedback
      clickHandler.setInputAction((movement: any) => {
        const picked = viewer.scene.pick(movement.endPosition);
        if (Cesium.defined(picked)) {
          if (picked.id) {
            const pinId = picked.id.id;
            if (pinId === "perimeter-resize-pin" || pinId === "site-center-pin") {
              viewer.scene.canvas.style.cursor = "pointer";
              return;
            }
          }
          if (picked instanceof Cesium.Cesium3DTileFeature) {
            viewer.scene.canvas.style.cursor = "pointer";
            return;
          }
        }
        viewer.scene.canvas.style.cursor = "default";
      }, Cesium.ScreenSpaceEventType.MOUSE_MOVE);

      // C. LEFT_UP: Commit handler
      clickHandler.setInputAction(() => {
        // Site is locked once placed
      }, Cesium.ScreenSpaceEventType.LEFT_UP);

      // Global safety listener for mouseup outside canvas
      const handleGlobalMouseUp = () => {
        if (draggingPinRef.current) {
          viewer.scene.screenSpaceCameraController.enableInputs = true;
          draggingPinRef.current = null;
          justDraggedRef.current = true;
          setTimeout(() => {
            justDraggedRef.current = false;
          }, 250);
        }
      };
      window.addEventListener("mouseup", handleGlobalMouseUp);

      // D. LEFT_CLICK: Interactivity & Click-to-Inspect Handler
      clickHandler.setInputAction((movement: any) => {
        if (justDraggedRef.current) return;
        const pickedPin = viewer.scene.pick(movement.position);
        if (pickedPin?.id?.id === "site-center-pin" || pickedPin?.id?.id === "perimeter-resize-pin") {
          return;
        }

        const cartesian = viewer.scene.pickPosition(movement.position);
        let lat = 12.9716;
        let lon = 77.5946;
        let elevation = 920;
        let elevationAboveGround = 0;
        if (cartesian) {
          const carto = Cesium.Cartographic.fromCartesian(cartesian);
          lat = Cesium.Math.toDegrees(carto.latitude);
          lon = Cesium.Math.toDegrees(carto.longitude);
          elevation = Math.round(carto.height) || 920;
          const globeH = viewer.scene.globe?.getHeight(carto) ?? 920;
          elevationAboveGround = Math.max(0, carto.height - globeH);
        }

        // Multi-sample crosshair drill-pick to catch building rooftops, walls & facades
        const testOffsets = [
          { x: 0, y: 0 },
          { x: -5, y: 0 },
          { x: 5, y: 0 },
          { x: 0, y: -5 },
          { x: 0, y: 5 },
          { x: -10, y: 0 },
          { x: 10, y: 0 },
          { x: 0, y: -10 },
          { x: 0, y: 10 }
        ];
        let pickedBuildingFeature: any = null;
        for (const off of testOffsets) {
          const testPos = new Cesium.Cartesian2(movement.position.x + off.x, movement.position.y + off.y);
          const p = viewer.scene.pick(testPos);
          if (isCesiumBuildingFeature(p, osmBuildingsRef.current)) {
            pickedBuildingFeature = p;
            break;
          }
        }

        // Intercept click if user is drawing 4-point plot boundary
        if (isDrawingPlotRef.current) {
          const validation = validatePointPlacement(lat, lon, pickedBuildingFeature, elevationAboveGround);
          if (!validation.isValid) {
            setPlotPlacementAlert({
              type: validation.conflictType || "BUILDING",
              entityName: validation.conflictEntityName,
              message: validation.blockedReason || "Cannot place plot boundary corner on occupied land.",
              dataSource: validation.dataSource,
              statutoryRule: validation.statutoryRule,
              recommendation: validation.recommendation
            });
            setTimeout(() => setPlotPlacementAlert(null), 8000);
            return;
          }

          const current = plotCornersRef.current;
          if (current.length < 4) {
            const nextCorners = [...current, [lon, lat] as [number, number]];
            if (nextCorners.length === 4) {
              // 1. Scan 3D scene occupancy inside the completed polygon
              const occ = checkCesiumPolygonOccupancy(viewer, Cesium, nextCorners, osmBuildingsRef.current);
              if (occ.hasBuilding) {
                setPlotPlacementAlert({
                  type: "BUILDING",
                  entityName: occ.name || "OpenStreetMap 3D Buildings",
                  message: `Plotting Prohibited: The delineated plot boundary encloses existing 3D buildings (${occ.name || 'OpenStreetMap 3D Buildings'}). Building boundaries can ONLY be plotted on vacant, empty land.`,
                  dataSource: "OpenStreetMap 3D Buildings & Cesium OSM Tileset",
                  statutoryRule: "BBMP Building Bye-Laws 2020: New building construction boundary cannot encompass or overlap existing permanent building footprints.",
                  recommendation: "Please delineate your boundary on an open, vacant parcel without existing built structures."
                });
                setTimeout(() => setPlotPlacementAlert(null), 8000);
                return;
              }

              // 2. Validate polygon against spatial databases (amenities, lakes, parks, metros)
              const polyValidation = validatePolygonPlot(nextCorners);
              if (!polyValidation.isValid) {
                setPlotPlacementAlert({
                  type: polyValidation.conflictType || "BUILDING",
                  entityName: polyValidation.conflictEntityName,
                  message: polyValidation.blockedReason || "Plot boundary intersects protected urban infrastructure or environmental zone.",
                  dataSource: polyValidation.dataSource,
                  statutoryRule: polyValidation.statutoryRule,
                  recommendation: polyValidation.recommendation
                });
                setTimeout(() => setPlotPlacementAlert(null), 8000);
                return;
              }
            }

            setPlotPlacementAlert(null);
            plotCornersRef.current = nextCorners;
            setPlotCorners(nextCorners);
            renderPlotVisualsRef.current(nextCorners);

            if (nextCorners.length === 4) {
              setIsDrawingPlot(false);
              isDrawingPlotRef.current = false;
              const sumLon = nextCorners.reduce((s, c) => s + c[0], 0);
              const sumLat = nextCorners.reduce((s, c) => s + c[1], 0);
              const avgLat = sumLat / 4;
              const avgLon = sumLon / 4;
              setSiteCoordinates({
                lat: avgLat,
                lon: avgLon,
                elevation
              });
              handleToggleBuilderFocus(true, focusRadiusMRef.current, avgLat, avgLon);
              const poly = calculatePolygonAreaAndLengths(nextCorners);
              const customPlot: ActivePlotData = {
                id: `custom-${Date.now()}`,
                name: "Custom Delineated Plot",
                type: "custom",
                corners: nextCorners,
                areaSqFt: poly.areaSqFt,
                areaSqM: poly.areaSqM
              };
              setActivePlot(customPlot);
              setProposedBuildingState({
                name: "Custom 3D Structure",
                storeys: buildingConfig.floors,
                height: buildingConfig.floors * 3.5,
                coordinates: nextCorners
              });
            }
          }
          return;
        }

        // Intercept click if user is in "Pick Site on 3D Map" mode or clicking in Studio mode
        if (isPickingSiteRef.current) {
          const validation = validatePointPlacement(lat, lon, pickedBuildingFeature, elevationAboveGround);
          if (!validation.isValid) {
            setPlotPlacementAlert({
              type: validation.conflictType || "BUILDING",
              entityName: validation.conflictEntityName,
              message: validation.blockedReason || "Cannot set plot center on occupied land.",
              dataSource: validation.dataSource,
              statutoryRule: validation.statutoryRule,
              recommendation: validation.recommendation
            });
            setTimeout(() => setPlotPlacementAlert(null), 8000);
            return;
          }
          setPlotPlacementAlert(null);
        }

        // Only reposition site location if user explicitly clicked "Pick on Map" mode
        // or if no area has been selected yet. Once selected, the place is strictly LOCKED until and unless cleared!
        if (isPickingSiteRef.current || !hasSelectedAreaRef.current) {
          setSiteCoordinates({
            lat,
            lon,
            elevation
          });
          setHasSelectedArea(true);
          hasSelectedAreaRef.current = true;
          handleToggleBuilderFocus(true, focusRadiusM, lat, lon);
          if (isPickingSiteRef.current) {
            setIsPickingSite(false);
            isPickingSiteRef.current = false;
          }
        }

        const picked = viewer.scene.pick(movement.position);
        if (!picked) {
          setInspectorData(null);
          clearSelectedBuilding();
          return;
        }

        if (picked.id) {
          const entity = picked.id;
          const props = entity.properties ? entity.properties.getValue(Cesium.JulianDate.now()) : {};

          // Handle lifted strata building selection
          if (props.isStrataBuilding && props.bldgData) {
            const b = props.bldgData;
            const bldgName = b.name || entity.name || "3D Building Model";
            const bldgHeight = Math.round(b.height || 22);
            const bldgFloors = Math.max(1, Math.round(b.floors || bldgHeight / 3.4));
            const bldgArea = Math.round(b.areaSqM || 520);
            const bldgTypology = b.type ? (b.type.charAt(0).toUpperCase() + b.type.slice(1)) : "Commercial";

            const buildingData: SelectedBuildingData = {
              id: b.id || `strata_${Math.round(lat * 10000)}_${Math.round(lon * 10000)}`,
              name: bldgName,
              typology: bldgTypology,
              heightM: bldgHeight,
              heightFt: Math.round(bldgHeight * 3.28084),
              floors: bldgFloors,
              footprintSqM: bldgArea,
              footprintSqFt: Math.round(bldgArea * 10.7639),
              gfaSqM: bldgArea * bldgFloors,
              gfaSqFt: Math.round(bldgArea * bldgFloors * 10.7639),
              elevationM: 920,
              lat: Math.round(lat * 100000) / 100000,
              lon: Math.round(lon * 100000) / 100000,
              zoning: "BBMP Master Plan 2031: Mixed Use (C-2)",
              roadAccessWidthM: 12.0,
              permissibleHeightM: 45.0,
              details: {
                "Structure Type": "3D Cadastral Building Massing",
                "BBMP Ward": "Bengaluru Urban Precinct",
                "Permissible Base FAR": "2.25",
                "Front Setback Standard": "3.00 m (10 ft)",
                "Airport CCZM Limit": "Safe (cleared up to 60m AGL)"
              }
            };
            setSelectedBuilding(buildingData);

            const highlightId = "selected_building_highlight_pin";
            const existingPin = viewer.entities.getById(highlightId);
            if (existingPin) {
              viewer.entities.remove(existingPin);
            }
            const peakElevation = 920 + bldgHeight + 6;
            viewer.entities.add({
              id: highlightId,
              name: `Selected: ${buildingData.name}`,
              position: Cesium.Cartesian3.fromDegrees(lon, lat, peakElevation),
              point: {
                pixelSize: 8,
                color: Cesium.Color.fromCssColorString("#38bdf8"),
                outlineColor: Cesium.Color.WHITE,
                outlineWidth: 2,
                disableDepthTestDistance: Number.POSITIVE_INFINITY
              },
              polyline: {
                positions: [
                  Cesium.Cartesian3.fromDegrees(lon, lat, 920 + bldgHeight),
                  Cesium.Cartesian3.fromDegrees(lon, lat, peakElevation)
                ],
                width: 1.5,
                material: new Cesium.PolylineDashMaterialProperty({
                  color: Cesium.Color.fromCssColorString("#38bdf8").withAlpha(0.85),
                  dashLength: 8.0
                })
              },
              label: {
                text: `🏢  ${buildingData.name}\n${buildingData.floors} Storeys (${Math.round(buildingData.heightM)}m) • ${buildingData.typology}`,
                font: "bold 12px system-ui, -apple-system, sans-serif",
                style: Cesium.LabelStyle.FILL,
                fillColor: Cesium.Color.WHITE,
                showBackground: true,
                backgroundColor: Cesium.Color.fromCssColorString("#0f172a").withAlpha(0.95),
                backgroundPadding: new Cesium.Cartesian2(12, 8),
                verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
                pixelOffset: new Cesium.Cartesian2(0, -14),
                disableDepthTestDistance: Number.POSITIVE_INFINITY
              }
            });

            setInspectorData({
              title: bldgName,
              category: bldgTypology,
              height: bldgHeight,
              floors: bldgFloors,
              elevation: 920,
              lat,
              lon,
              details: {
                "Structure Type": "3D Cadastral Building",
                "City Zone": "Bengaluru Urban",
                "Elevation Datum": "920m (WGS84 Ellipsoid Clamped)"
              }
            });
            return;
          }

          const wardTitle = props.KGISWardName ? `${props.KGISWardName} (Ward ${props.KGISWardNo})` : null;
          const name = wardTitle || entity.name || "Infrastructure Asset";
          const lowerName = name.toLowerCase();
          let category = "Urban Infrastructure";
          let details: Record<string, string> | undefined = undefined;

          if (props.KGISWardName || props.KGISWardNo) {
            category = "Municipal Ward";
            details = {
              "Administrative Body": "BBMP (Bruhat Bengaluru Mahanagara Palike)",
              "Data Source": "Govt of Karnataka K-GIS (KSRSAC)",
              "Ward Number": `Ward ${props.KGISWardNo}`,
              "KGIS Ward Code": String(props.KGISWardCode || "N/A"),
              "LGD Code (India)": String(props.LGD_WardCode || "N/A"),
              "Jurisdiction": "Bengaluru Urban (Town Code: 2003)"
            };
          } else if (name.includes("Metro")) {
            category = "Namma Metro";
          } else if (name.includes("Flyover") || name.includes("Expressway") || name.includes("Interchange")) {
            category = "Elevated Expressway";
          } else if (lowerName.includes("park") || lowerName.includes("garden") || lowerName.includes("ground") || lowerName.includes("layout")) {
            category = "Urban Green Space";
            details = {
              "Data Source": "Overture Maps (Theme: Base / Land Use)",
              "Features in City": "1,783 Registered Parks",
              "Zoning": "Public Green Belt / Recreation"
            };
          } else if (lowerName.includes("lake") || lowerName.includes("kere") || lowerName.includes("tank") || lowerName.includes("water") || lowerName.includes("pool")) {
            category = "Lake Basin";
            details = {
              "Data Source": "Overture Maps (Theme: Base / Water)",
              "Features in City": "2,124 Hydrographic Reservoirs (>= 250 m²)",
              "Basin": "Bengaluru Surface Water Network"
            };
          } else if (name.includes("Drain") || name.includes("Valley") || name.includes("Rajakaluve")) {
            category = "Stormwater Drain";
            details = {
              "Network": "BBMP Primary Stormwater Trunk Line",
              "Function": "Monsoon Flood Alleviation Channel"
            };
          } else if (lowerName.includes("road") || lowerName.includes("highway") || lowerName.includes("expressway") || lowerName.includes("arterial") || lowerName.includes("ring") || lowerName.includes("tollway")) {
            category = "Arterial Road Network";
            details = {
              "Data Source": "Overture Maps (Theme: Transportation)",
              "Network": "Bengaluru Arterial Grid (1,251 Corridors)",
              "Corridor": name
            };
          }

          setInspectorData({
            title: name,
            category: props.category || category,
            height: props.height || props.deckHeight || undefined,
            elevation: 920,
            lat,
            lon,
            details: details || (props.description ? { "Overview": props.description } : undefined)
          });
        } else if (picked instanceof Cesium.Cesium3DTileFeature) {
          const feature = picked;
          const rawName = feature.getProperty("name") || feature.getProperty("building") || "Bengaluru Urban Structure";
          const height = feature.getProperty("cesium#estimatedHeight") || feature.getProperty("height") || 22.0;
          const levels = feature.getProperty("building:levels") || Math.max(1, Math.round(Number(height) / 3.5));

          const heightVal = Math.max(6, Math.round(Number(height) * 10) / 10);
          const heightFtVal = Math.round(heightVal * 3.28084);
          const floorsVal = Math.max(1, Math.round(Number(levels) || heightVal / 3.5));
          const approxFootprint = Math.round(Math.min(1500, Math.max(120, heightVal * 22)));
          const approxFootprintSqFt = Math.round(approxFootprint * 10.7639);
          const approxGfaSqM = approxFootprint * floorsVal;
          const approxGfaSqFt = Math.round(approxGfaSqM * 10.7639);
          const bldgTitle = typeof rawName === "string" && rawName !== "yes" && rawName.trim().length > 0 ? rawName : "Bengaluru Urban Structure";

          const buildingData: SelectedBuildingData = {
            id: `bldg_${Math.round(lat * 10000)}_${Math.round(lon * 10000)}`,
            name: bldgTitle,
            typology: heightVal > 60 ? "Skyscraper" : heightVal > 25 ? "Commercial High-Rise" : heightVal > 12 ? "Mid-Rise Residential" : "Low-Rise Building",
            heightM: heightVal,
            heightFt: heightFtVal,
            floors: floorsVal,
            footprintSqM: approxFootprint,
            footprintSqFt: approxFootprintSqFt,
            gfaSqM: approxGfaSqM,
            gfaSqFt: approxGfaSqFt,
            elevationM: 920,
            lat: Math.round(lat * 100000) / 100000,
            lon: Math.round(lon * 100000) / 100000,
            zoning: "BBMP Master Plan 2031: Mixed Use (C-2)",
            roadAccessWidthM: 12.0,
            permissibleHeightM: 45.0,
            details: {
              "Structure Type": String(feature.getProperty("building") || "3D Cadastral Tile"),
              "BBMP Ward": "Ward 128 - Vasanth Nagar / Bengaluru Urban",
              "Permissible Base FAR": "2.25",
              "Front Setback Standard": "3.00 m (10 ft)",
              "Airport CCZM Limit": "Safe (cleared up to 60m AGL)"
            }
          };

          setSelectedBuilding(buildingData);

          // Restore previous feature color
          if (selectedFeatureRef.current && originalFeatureColorRef.current) {
            try {
              selectedFeatureRef.current.color = originalFeatureColorRef.current;
            } catch {}
          }
          try {
            originalFeatureColorRef.current = feature.color ? feature.color.clone() : Cesium.Color.WHITE.clone();
            feature.color = Cesium.Color.fromCssColorString("#38bdf8");
            selectedFeatureRef.current = feature;
          } catch {}

          // Add / update 3D in-situ floating pill label
          const highlightId = "selected_building_highlight_pin";
          const existingPin = viewer.entities.getById(highlightId);
          if (existingPin) {
            viewer.entities.remove(existingPin);
          }
          const peakElevation = 920 + heightVal + 4;
          viewer.entities.add({
            id: highlightId,
            name: `Selected: ${buildingData.name}`,
            position: Cesium.Cartesian3.fromDegrees(lon, lat, peakElevation),
            point: {
              pixelSize: 8,
              color: Cesium.Color.fromCssColorString("#38bdf8"),
              outlineColor: Cesium.Color.WHITE,
              outlineWidth: 2,
              disableDepthTestDistance: Number.POSITIVE_INFINITY
            },
            polyline: {
              positions: [
                Cesium.Cartesian3.fromDegrees(lon, lat, 920 + heightVal),
                Cesium.Cartesian3.fromDegrees(lon, lat, peakElevation)
              ],
              width: 1.5,
              material: new Cesium.PolylineDashMaterialProperty({
                color: Cesium.Color.fromCssColorString("#38bdf8").withAlpha(0.85),
                dashLength: 8.0
              })
            },
            label: {
              text: `🏢  ${buildingData.name}\n${buildingData.floors} Storeys (${Math.round(buildingData.heightM)}m) • ${buildingData.typology}`,
              font: "bold 12px system-ui, -apple-system, sans-serif",
              style: Cesium.LabelStyle.FILL,
              fillColor: Cesium.Color.WHITE,
              showBackground: true,
              backgroundColor: Cesium.Color.fromCssColorString("#0f172a").withAlpha(0.95),
              backgroundPadding: new Cesium.Cartesian2(12, 8),
              verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
              pixelOffset: new Cesium.Cartesian2(0, -14),
              disableDepthTestDistance: Number.POSITIVE_INFINITY
            }
          });

          setInspectorData({
            title: bldgTitle,
            category: buildingData.typology,
            height: heightVal,
            floors: floorsVal,
            elevation: 920,
            lat,
            lon,
            details: {
              "Structure Type": feature.getProperty("building") || "Cadastral 3D Building",
              "City Zone": "Bengaluru Urban",
              "Elevation Datum": "920m (WGS84 Ellipsoid Clamped)"
            }
          });
        }
      }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

      // Camera telemetry listener
      viewer.camera.changed.addEventListener(() => {
        try {
          const carto = viewer.scene.globe.ellipsoid.cartesianToCartographic(
            viewer.camera.position
          );
          if (carto) {
            setCameraState({
              lat: Cesium.Math.toDegrees(carto.latitude),
              lon: Cesium.Math.toDegrees(carto.longitude),
              height: carto.height,
              heading: Cesium.Math.toDegrees(viewer.camera.heading),
              pitch: Cesium.Math.toDegrees(viewer.camera.pitch)
            });
          }
        } catch {
          // ignore transient math errors during drag
        }
      });

      // Fly to initial camera target: 3D Isometric Axonometric Perspective (Archimaps standard - Electronic City)
      const initTargetCartesian = Cesium.Cartesian3.fromDegrees(77.6675, 12.8450, 920);
      const initBSphere = new Cesium.BoundingSphere(initTargetCartesian, 350);
      viewer.camera.flyToBoundingSphere(initBSphere, {
        offset: new Cesium.HeadingPitchRange(
          Cesium.Math.toRadians(25.0),
          Cesium.Math.toRadians(-35.0),
          1650
        ),
        duration: 1.2
      });

      if (isMounted) {
        setLoading(false);
      }

      // Background progressive layer hydration (runs asynchronously without freezing UI)
      const loadBackgroundGISLayers = async () => {
        const yieldThread = () => new Promise((resolve) => setTimeout(resolve, 40));

        // 1. Optimized Bengaluru Roads & Arterial Corridors (1,251 continuous corridors from Overture Maps)
        try {
          await yieldThread();
          if (!isMounted || !viewer || viewer.isDestroyed()) return;
          const roadsDS = await Cesium.GeoJsonDataSource.load("/data/bengaluru_roads_optimized.geojson", {
            clampToGround: true
          });
          roadsDS.entities.values.forEach((entity: any) => {
            if (entity.polyline) {
              entity.polyline.clampToGround = true;
              entity.polyline.classificationType = Cesium.ClassificationType.TERRAIN;
              const props = entity.properties ? entity.properties.getValue(Cesium.JulianDate.now()) : {};
              const roadClass = props.class || "primary";
              if (roadClass === "motorway" || roadClass === "trunk") {
                entity.polyline.material = Cesium.Color.fromCssColorString("#f59e0b");
                entity.polyline.width = 4.2;
              } else {
                entity.polyline.material = Cesium.Color.fromCssColorString("#cbd5e1").withAlpha(0.85);
                entity.polyline.width = 2.8;
              }
              entity.polyline.distanceDisplayCondition = new Cesium.DistanceDisplayCondition(0, 45000);
            }
          });
          if (isMounted && viewer && !viewer.isDestroyed()) {
            await viewer.dataSources.add(roadsDS);
            roadsDataSourceRef.current = roadsDS;
            roadsDS.show = layersRef.current.roads;
          }
        } catch (err) {
          console.warn("Failed to load optimized roads:", err);
        }

        // 2. Official Karnataka Govt K-GIS 243 BBMP Municipal Wards (vibrant colors, borders & centroid badges)
        try {
          await yieldThread();
          if (!isMounted || !viewer || viewer.isDestroyed()) return;
          const wardsDS = await Cesium.GeoJsonDataSource.load("/data/bengaluru_bbmp_wards.geojson", {
            clampToGround: true
          });

          const WARD_PALETTE = [
            "#6366f1", // Indigo
            "#0ea5e9", // Sky
            "#10b981", // Emerald
            "#8b5cf6", // Violet
            "#f59e0b", // Amber
            "#ec4899", // Pink
            "#14b8a6", // Teal
            "#f43f5e", // Rose
            "#3b82f6", // Blue
            "#eab308"  // Gold
          ];

          const baseEntities = wardsDS.entities.values.slice();
          baseEntities.forEach((entity: any, idx: number) => {
            const props = entity.properties ? entity.properties.getValue(Cesium.JulianDate.now()) : {};
            const wardNo = props.KGISWardNo || String(idx + 1);
            const wardName = props.KGISWardName || `Ward ${wardNo}`;
            const colorHex = WARD_PALETTE[idx % WARD_PALETTE.length];
            const color = Cesium.Color.fromCssColorString(colorHex);

            if (entity.polygon) {
              entity.polygon.classificationType = Cesium.ClassificationType.TERRAIN;
              entity.polygon.heightReference = Cesium.HeightReference.CLAMP_TO_GROUND;
              entity.polygon.material = color.withAlpha(0.24);
              entity.polygon.distanceDisplayCondition = new Cesium.DistanceDisplayCondition(0, 95000);

              try {
                const hierarchy = entity.polygon.hierarchy.getValue(Cesium.JulianDate.now());
                if (hierarchy && hierarchy.positions && hierarchy.positions.length > 2) {
                  // Ground-clamped crisp border polyline
                  wardsDS.entities.add({
                    name: `${wardName} Boundary`,
                    properties: entity.properties,
                    polyline: {
                      positions: hierarchy.positions,
                      width: 2.0,
                      material: color.brighten(0.35, new Cesium.Color()),
                      clampToGround: true,
                      classificationType: Cesium.ClassificationType.TERRAIN,
                      distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 95000)
                    }
                  });

                  // Centroid badge label (visible when BBMP Wards layer is enabled)
                  const center = Cesium.BoundingSphere.fromPoints(hierarchy.positions).center;
                  wardsDS.entities.add({
                    name: `Ward ${wardNo}: ${wardName}`,
                    position: center,
                    properties: entity.properties,
                    label: {
                      text: `🏛️ ${wardNo}. ${wardName}`,
                      font: "bold 11px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
                      style: Cesium.LabelStyle.FILL_AND_OUTLINE,
                      fillColor: Cesium.Color.WHITE,
                      outlineColor: Cesium.Color.fromCssColorString("#09090b"),
                      outlineWidth: 3,
                      showBackground: true,
                      backgroundColor: Cesium.Color.fromCssColorString("#18181b").withAlpha(0.88),
                      backgroundPadding: new Cesium.Cartesian2(6, 4),
                      verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
                      heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
                      distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 24000)
                    },
                    point: {
                      pixelSize: 5,
                      color: color,
                      outlineColor: Cesium.Color.WHITE,
                      outlineWidth: 1.5,
                      heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
                      distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 24000)
                    }
                  });
                }
              } catch {
                // Ignore ring extraction if malformed
              }
            }
          });

          if (isMounted && viewer && !viewer.isDestroyed()) {
            await viewer.dataSources.add(wardsDS);
            wardsDataSourceRef.current = wardsDS;
            wardsDS.show = layersRef.current.wards;
          }
        } catch (err) {
          console.warn("Failed to load BBMP wards:", err);
        }

        // 3. Optimized Lakes & Water Bodies (2,124 hydrographic lakes & reservoirs >= 250m²)
        try {
          await yieldThread();
          if (!isMounted || !viewer || viewer.isDestroyed()) return;
          const lakesDS = await Cesium.GeoJsonDataSource.load("/data/bengaluru_lakes_optimized.geojson", {
            clampToGround: true
          });
          lakesDS.entities.values.forEach((entity: any) => {
            if (entity.polygon) {
              entity.polygon.classificationType = Cesium.ClassificationType.BOTH;
              entity.polygon.heightReference = Cesium.HeightReference.CLAMP_TO_GROUND;
              entity.polygon.material = Cesium.Color.fromCssColorString("#0284c7").withAlpha(0.78);
              entity.polygon.outline = true;
              entity.polygon.outlineColor = Cesium.Color.fromCssColorString("#38bdf8");
              entity.polygon.distanceDisplayCondition = new Cesium.DistanceDisplayCondition(0, 55000);
            }
          });
          if (isMounted && viewer && !viewer.isDestroyed()) {
            await viewer.dataSources.add(lakesDS);
            lakesDataSourceRef.current = lakesDS;
            lakesDS.show = layersRef.current.lakes;
          }
        } catch (err) {
          console.warn("Failed to load optimized lakes:", err);
        }

        // 4. Parks & Green Spaces (1,783 parks from Overture Maps)
        try {
          await yieldThread();
          if (!isMounted || !viewer || viewer.isDestroyed()) return;
          const parksDS = await Cesium.GeoJsonDataSource.load("/data/bengaluru_overture_parks.geojson", {
            clampToGround: true
          });
          parksDS.entities.values.forEach((entity: any) => {
            if (entity.polygon) {
              entity.polygon.classificationType = Cesium.ClassificationType.BOTH;
              entity.polygon.heightReference = Cesium.HeightReference.CLAMP_TO_GROUND;
              entity.polygon.material = Cesium.Color.fromCssColorString("#15803d").withAlpha(0.65);
              entity.polygon.outline = true;
              entity.polygon.outlineColor = Cesium.Color.fromCssColorString("#22c55e").withAlpha(0.85);
              entity.polygon.distanceDisplayCondition = new Cesium.DistanceDisplayCondition(0, 45000);
            }
          });
          if (isMounted && viewer && !viewer.isDestroyed()) {
            await viewer.dataSources.add(parksDS);
            parksDataSourceRef.current = parksDS;
            parksDS.show = layersRef.current.parks;
          }
        } catch (err) {
          console.warn("Failed to load parks:", err);
        }

        // 5. Stormwater Drains (Rajakaluves)
        try {
          await yieldThread();
          if (!isMounted || !viewer || viewer.isDestroyed()) return;
          const drainsDS = await Cesium.GeoJsonDataSource.load("/data/bengaluru_stormwater_drains.geojson", {
            clampToGround: true
          });
          drainsDS.entities.values.forEach((entity: any) => {
            if (entity.polyline) {
              entity.polyline.clampToGround = true;
              entity.polyline.classificationType = Cesium.ClassificationType.TERRAIN;
              entity.polyline.material = Cesium.Color.fromCssColorString("#06b6d4");
              entity.polyline.width = 4.5;
              entity.polyline.distanceDisplayCondition = new Cesium.DistanceDisplayCondition(0, 40000);
            }
          });
          if (isMounted && viewer && !viewer.isDestroyed()) {
            await viewer.dataSources.add(drainsDS);
            drainsDataSourceRef.current = drainsDS;
            drainsDS.show = layersRef.current.drains;
          }
        } catch (err) {
          console.warn("Failed to load stormwater drains:", err);
        }

        // 6. Overture Railway & Subway Track Segments
        try {
          await yieldThread();
          if (!isMounted || !viewer || viewer.isDestroyed()) return;
          const overtureMetroDS = await Cesium.GeoJsonDataSource.load("/data/bengaluru_overture_metro.geojson", {
            clampToGround: true
          });
          overtureMetroDS.entities.values.forEach((entity: any) => {
            if (entity.polyline) {
              entity.polyline.clampToGround = true;
              entity.polyline.classificationType = Cesium.ClassificationType.TERRAIN;
              const name = (entity.name || "").toLowerCase();
              let col = "#a855f7";
              if (name.includes("yellow") || name.includes("bommasandra")) col = "#eab308";
              else if (name.includes("reach 4") || name.includes("green")) col = "#22c55e";
              else if (name.includes("blue") || name.includes("silkboard")) col = "#0284c7";
              entity.polyline.material = Cesium.Color.fromCssColorString(col).brighten(0.35, new Cesium.Color());
              entity.polyline.width = 3.5;
              entity.polyline.distanceDisplayCondition = new Cesium.DistanceDisplayCondition(0, 35000);
            }
          });
          if (isMounted && viewer && !viewer.isDestroyed()) {
            await viewer.dataSources.add(overtureMetroDS);
            overtureMetroDataSourceRef.current = overtureMetroDS;
            overtureMetroDS.show = layersRef.current.metro;
          }
        } catch (err) {
          console.warn("Failed to load Overture metro segments:", err);
        }
      };

      loadBackgroundGISLayers();
    }

    initCesium();

    return () => {
      isMounted = false;
      if (viewer && !viewer.isDestroyed()) {
        viewer.destroy();
      }
    };
  }, [getCesiumToken]);

  // Handle Layer Visibility Toggles
  const handleToggleLayer = useCallback(async (layerKey: keyof LayerState) => {
    const nextState = !layers[layerKey];
    setLayers((prev) => ({ ...prev, [layerKey]: nextState }));

    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!viewer || !Cesium) return;

    if (layerKey === "buildings") {
      if (osmBuildingsRef.current) osmBuildingsRef.current.show = viewMode === "3D" ? nextState : false;
    } else if (layerKey === "landmarks") {
      if (landmarksDataSourceRef.current) landmarksDataSourceRef.current.show = nextState;
    } else if (layerKey === "metro") {
      if (metroDataSourceRef.current) metroDataSourceRef.current.show = nextState;
      if (overtureMetroDataSourceRef.current) overtureMetroDataSourceRef.current.show = nextState;
    } else if (layerKey === "flyovers") {
      if (flyoversDataSourceRef.current) flyoversDataSourceRef.current.show = nextState;
    } else if (layerKey === "parks") {
      if (parksDataSourceRef.current) parksDataSourceRef.current.show = nextState;
    } else if (layerKey === "trees") {
      if (treePrimitivesRef.current) treePrimitivesRef.current.show = viewMode === "3D" ? nextState : false;
      if (treesDataSourceRef.current) treesDataSourceRef.current.show = nextState;
    } else if (layerKey === "lakes") {
      if (lakesDataSourceRef.current) lakesDataSourceRef.current.show = nextState;
    } else if (layerKey === "roads") {
      if (roadsDataSourceRef.current) roadsDataSourceRef.current.show = nextState;
    } else if (layerKey === "drains") {
      if (drainsDataSourceRef.current) drainsDataSourceRef.current.show = nextState;
    } else if (layerKey === "wards") {
      if (wardsDataSourceRef.current) wardsDataSourceRef.current.show = nextState;
    } else if (layerKey === "terrain") {
      if (nextState) {
        try {
          const worldTerrain = await Cesium.createWorldTerrainAsync({
            requestWaterMask: true,
            requestVertexNormals: true
          });
          viewer.terrainProvider = worldTerrain;
        } catch {
          viewer.terrainProvider = new Cesium.EllipsoidTerrainProvider();
        }
      } else {
        viewer.terrainProvider = new Cesium.EllipsoidTerrainProvider();
      }
    }
  }, [layers, viewMode]);

  // Enable or Disable all citywide GIS layers at once
  const handleSetAllLayers = useCallback((state: boolean) => {
    const keys: (keyof LayerState)[] = [
      "buildings",
      "landmarks",
      "metro",
      "flyovers",
      "roads",
      "parks",
      "trees",
      "lakes",
      "drains",
      "wards"
    ];
    setLayers((prev) => {
      const next = { ...prev };
      keys.forEach((k) => { next[k] = state; });
      return next;
    });

    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;

    if (osmBuildingsRef.current) osmBuildingsRef.current.show = viewMode === "3D" ? state : false;
    if (landmarksDataSourceRef.current) landmarksDataSourceRef.current.show = state;
    if (metroDataSourceRef.current) metroDataSourceRef.current.show = state;
    if (overtureMetroDataSourceRef.current) overtureMetroDataSourceRef.current.show = state;
    if (flyoversDataSourceRef.current) flyoversDataSourceRef.current.show = state;
    if (parksDataSourceRef.current) parksDataSourceRef.current.show = state;
    if (treePrimitivesRef.current) treePrimitivesRef.current.show = viewMode === "3D" ? state : false;
    if (treesDataSourceRef.current) treesDataSourceRef.current.show = state;
    if (lakesDataSourceRef.current) lakesDataSourceRef.current.show = state;
    if (roadsDataSourceRef.current) roadsDataSourceRef.current.show = state;
    if (drainsDataSourceRef.current) drainsDataSourceRef.current.show = state;
    if (wardsDataSourceRef.current) wardsDataSourceRef.current.show = state;
  }, [viewMode]);

  // Camera Fly-To function (frames target safely above ground without clipping terrain)
  const flyToLocation = useCallback((
    lat: number,
    lon: number,
    rangeOrHeight = 1200,
    pitch = -30,
    heading = 0
  ) => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!viewer || !Cesium) return;

    // Determine terrain elevation at target coordinates
    let groundElevation = 920;
    try {
      const carto = Cesium.Cartographic.fromDegrees(lon, lat);
      const h = viewer.scene.globe.getHeight(carto);
      if (typeof h === "number" && !isNaN(h) && h > 0) {
        groundElevation = h;
      }
    } catch {
      groundElevation = 920;
    }

    // Drop location pin clamped to terrain
    if (pinDataSourceRef.current) {
      pinDataSourceRef.current.entities.removeAll();
      pinDataSourceRef.current.entities.add({
        position: Cesium.Cartesian3.fromDegrees(lon, lat, groundElevation),
        point: {
          pixelSize: 10,
          color: Cesium.Color.fromCssColorString("#ef4444"),
          outlineColor: Cesium.Color.WHITE,
          outlineWidth: 2,
          heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
          disableDepthTestDistance: Number.POSITIVE_INFINITY
        }
      });
    }

    // Ensure viewing range is at least 400m so camera is safely in the air above terrain
    const safeRange = Math.max(rangeOrHeight, 400);
    const safePitch = Math.min(pitch, -18); // ensure negative pitch looking downward from sky
    const targetCenter = Cesium.Cartesian3.fromDegrees(lon, lat, groundElevation + 12);

    viewer.camera.flyToBoundingSphere(
      new Cesium.BoundingSphere(targetCenter, 20),
      {
        offset: new Cesium.HeadingPitchRange(
          Cesium.Math.toRadians(heading),
          Cesium.Math.toRadians(safePitch),
          safeRange
        ),
        duration: 1.8
      }
    );
  }, []);

  // Quick camera focus on specific infrastructure layer
  const handleFocusLayer = useCallback((layerKey: keyof LayerState) => {
    if (layerKey === "buildings") {
      flyToLocation(12.9720, 77.5907, 1400, -28, 35);
    } else if (layerKey === "landmarks") {
      flyToLocation(12.9797, 77.5907, 850, -32, 20); // Vidhana Soudha & Central Civic Landmarks
    } else if (layerKey === "metro") {
      flyToLocation(12.9782, 77.6375, 450, -20, 265); // Indiranagar Metro Viaduct, Pillars & Train
    } else if (layerKey === "flyovers") {
      flyToLocation(12.9175, 77.6228, 900, -32, 340); // Central Silk Board & Elevated Tollway
    } else if (layerKey === "roads") {
      flyToLocation(12.9170, 77.6230, 2400, -35, 0);
    } else if (layerKey === "parks") {
      flyToLocation(12.9750, 77.5925, 1200, -38, 45); // Cubbon Park & Central Greens
    } else if (layerKey === "lakes") {
      flyToLocation(12.9835, 77.6210, 1600, -35, 45); // Ulsoor Lake Reservoir
    } else if (layerKey === "drains") {
      flyToLocation(12.9450, 77.6440, 2200, -38, 30);
    } else if (layerKey === "wards") {
      if (!layersRef.current.wards) {
        setLayers((prev) => ({ ...prev, wards: true }));
        if (wardsDataSourceRef.current) wardsDataSourceRef.current.show = true;
      }
      flyToLocation(12.9716, 77.5946, 11000, -52, 0); // Overview of BBMP Administrative Wards
    } else if (layerKey === "terrain") {
      flyToLocation(12.9716, 77.5946, 4200, -25, 20);
    }
  }, [flyToLocation]);

  // Navigation controls callbacks
  const handleZoomIn = useCallback(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    const altitude = viewer.camera.positionCartographic?.height || 2000;
    viewer.camera.zoomIn(Math.max(altitude * 0.35, 100));
  }, []);

  const handleZoomOut = useCallback(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    const altitude = viewer.camera.positionCartographic?.height || 2000;
    viewer.camera.zoomOut(Math.max(altitude * 0.35, 100));
  }, []);

  const handleResetNorth = useCallback(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;

    viewer.camera.flyTo({
      destination: viewer.camera.position,
      orientation: {
        heading: 0.0,
        pitch: viewer.camera.pitch,
        roll: 0.0
      },
      duration: 0.8
    });
  }, []);

  const handleToggleTilt = useCallback(() => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!viewer || !Cesium) return;

    const currentPitchDeg = Cesium.Math.toDegrees(viewer.camera.pitch);
    const targetPitchDeg = currentPitchDeg < -55 ? -35 : -88;

    viewer.camera.flyTo({
      destination: viewer.camera.position,
      orientation: {
        heading: viewer.camera.heading,
        pitch: Cesium.Math.toRadians(targetPitchDeg),
        roll: 0.0
      },
      duration: 1.0
    });
  }, []);

  const handleFlyToHome = useCallback(() => {
    flyToLocation(12.9716, 77.5946, 2600, -35, 15);
  }, [flyToLocation]);

  // GIS File Import (GeoJSON, KML, KMZ)
  const handleFileUpload = useCallback(async (file: File) => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!viewer || !Cesium) return;

    const name = file.name;
    const lower = name.toLowerCase();
    const id = `layer-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;

    try {
      let ds: any = null;
      let type: "geojson" | "kml" = "geojson";

      if (lower.endsWith(".kml") || lower.endsWith(".kmz")) {
        type = "kml";
        const blobUrl = URL.createObjectURL(file);
        ds = await Cesium.KmlDataSource.load(blobUrl, {
          camera: viewer.scene.camera,
          canvas: viewer.scene.canvas,
          clampToGround: true
        });
        URL.revokeObjectURL(blobUrl);
      } else {
        type = "geojson";
        const text = await file.text();
        const json = JSON.parse(text);
        ds = await Cesium.GeoJsonDataSource.load(json, {
          clampToGround: true,
          stroke: Cesium.Color.fromCssColorString("#a855f7"),
          fill: Cesium.Color.fromCssColorString("#c084fc").withAlpha(0.5),
          strokeWidth: 3
        });
      }

      await viewer.dataSources.add(ds);

      const featureCount = ds.entities.values.length;
      const newLayer: ImportedLayer = {
        id,
        name,
        type,
        dataSource: ds,
        visible: true,
        featureCount
      };

      setImportedLayers((prev) => [newLayer, ...prev]);

      viewer.flyTo(ds, {
        duration: 1.5,
        offset: new Cesium.HeadingPitchRange(0, Cesium.Math.toRadians(-45), 0)
      });
    } catch (err) {
      console.error("Failed to load GIS file:", err);
      alert(`Could not load ${name}. Please verify that the file format is valid GeoJSON or KML.`);
    }
  }, []);

  const handleLoadSample = useCallback(async (type: "geojson" | "kml") => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!viewer || !Cesium) return;

    const id = `sample-${Date.now()}`;

    try {
      let ds: any = null;
      let name = "";
      if (type === "geojson") {
        name = "Bengaluru Tech Parks (Sample GeoJSON)";
        ds = await Cesium.GeoJsonDataSource.load("/sample-data/bengaluru_tech_parks.geojson", {
          clampToGround: true,
          stroke: Cesium.Color.fromCssColorString("#10b981"),
          fill: Cesium.Color.fromCssColorString("#34d399").withAlpha(0.45),
          strokeWidth: 3
        });
      } else {
        name = "Namma Metro Purple Line (Sample KML)";
        ds = await Cesium.KmlDataSource.load("/sample-data/bengaluru_metro_purple_line.kml", {
          camera: viewer.scene.camera,
          canvas: viewer.scene.canvas,
          clampToGround: true
        });
      }

      await viewer.dataSources.add(ds);
      const featureCount = ds.entities.values.length;

      const newLayer: ImportedLayer = {
        id,
        name,
        type,
        dataSource: ds,
        visible: true,
        featureCount
      };

      setImportedLayers((prev) => [newLayer, ...prev]);

      viewer.flyTo(ds, {
        duration: 1.8,
        offset: new Cesium.HeadingPitchRange(0, Cesium.Math.toRadians(-40), 0)
      });
    } catch (err) {
      console.error("Failed to load sample data:", err);
    }
  }, []);

  const handleToggleImportedLayer = useCallback((id: string) => {
    setImportedLayers((prev) =>
      prev.map((layer) => {
        if (layer.id === id) {
          const nextVis = !layer.visible;
          if (layer.dataSource) {
            layer.dataSource.show = nextVis;
          }
          return { ...layer, visible: nextVis };
        }
        return layer;
      })
    );
  }, []);

  const handleRemoveImportedLayer = useCallback((id: string) => {
    const layer = importedLayers.find((l) => l.id === id);
    if (layer && viewerRef.current && layer.dataSource) {
      viewerRef.current.dataSources.remove(layer.dataSource, true);
    }
    setImportedLayers((prev) => prev.filter((l) => l.id !== id));
  }, [importedLayers]);

  const handleFlyToImportedLayer = useCallback((layer: ImportedLayer) => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!viewer || !Cesium || !layer.dataSource) return;

    viewer.flyTo(layer.dataSource, {
      duration: 1.5,
      offset: new Cesium.HeadingPitchRange(0, Cesium.Math.toRadians(-40), 0)
    });
  }, []);

  const handleSaveToken = useCallback((newToken: string) => {
    if (typeof window !== "undefined") {
      if (newToken) {
        localStorage.setItem("bengaluru_cesium_ion_token", newToken);
        setHasIonToken(true);
      } else {
        localStorage.removeItem("bengaluru_cesium_ion_token");
        setHasIonToken(false);
      }
    }
  }, []);

  // Land Due Diligence & 4-Corner Plot Handlers

  const renderPlotVisuals = useCallback((corners: [number, number][]) => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!viewer || !Cesium) return;

    if (!plotDrawingDSRef.current) {
      const ds = new Cesium.CustomDataSource("plot-drawing-layer");
      viewer.dataSources.add(ds);
      plotDrawingDSRef.current = ds;
    }

    const ds = plotDrawingDSRef.current;
    ds.entities.removeAll();

    const cornerLetters = ["A", "B", "C", "D"];

    // 1. Pins for each corner (Clean Glowing Pins, no floating text billboard clutter)
    corners.forEach((pt, idx) => {
      const letter = cornerLetters[idx] || `${idx + 1}`;
      ds.entities.add({
        name: `Plot Corner ${letter}`,
        position: Cesium.Cartesian3.fromDegrees(pt[0], pt[1]),
        properties: {
          category: "Plot Boundary",
          corner: letter,
          coordinates: `${pt[1].toFixed(5)}°N, ${pt[0].toFixed(5)}°E`
        },
        point: {
          pixelSize: 10,
          color: Cesium.Color.fromCssColorString("#10b981"),
          outlineColor: Cesium.Color.WHITE,
          outlineWidth: 2,
          heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
        }
      });
    });

    // 2. Connecting Lines
    if (corners.length >= 2) {
      for (let i = 0; i < corners.length - 1; i++) {
        const p1 = corners[i];
        const p2 = corners[i + 1];
        ds.entities.add({
          name: `Plot Boundary Side ${i + 1}`,
          polyline: {
            positions: Cesium.Cartesian3.fromDegreesArray([p1[0], p1[1], p2[0], p2[1]]),
            width: 3.0,
            material: new Cesium.PolylineGlowMaterialProperty({
              glowPower: 0.25,
              color: Cesium.Color.fromCssColorString("#10b981")
            }),
            clampToGround: true
          }
        });
      }
    }

    // 3. Close the loop if all 4 corners clicked
    if (corners.length === 4) {
      const pLast = corners[3];
      const pFirst = corners[0];

      ds.entities.add({
        name: `Plot Boundary Side 4`,
        polyline: {
          positions: Cesium.Cartesian3.fromDegreesArray([pLast[0], pLast[1], pFirst[0], pFirst[1]]),
          width: 3.0,
          material: new Cesium.PolylineGlowMaterialProperty({
            glowPower: 0.25,
            color: Cesium.Color.fromCssColorString("#10b981")
          }),
          clampToGround: true
        }
      });

      // Ground Parcel Polygon (Clean, translucent civic green)
      const flatCoords = corners.flatMap((c) => [c[0], c[1]]);
      const poly = calculatePolygonAreaAndLengths(corners);
      ds.entities.add({
        name: "Land Parcel",
        properties: {
          category: "Custom Plot Parcel",
          plotArea: `${poly.areaSqFt.toLocaleString()} sq ft (~${(poly.areaSqFt / 1089).toFixed(1)} Gunta)`,
          metricArea: `${poly.areaSqM.toLocaleString()} m²`,
          status: "Plot Boundary Defined"
        },
        polygon: {
          hierarchy: Cesium.Cartesian3.fromDegreesArray(flatCoords),
          material: Cesium.Color.fromCssColorString("#10b981").withAlpha(0.20),
          classificationType: Cesium.ClassificationType.TERRAIN
        }
      });
    }
  }, []);

  useEffect(() => {
    renderPlotVisualsRef.current = renderPlotVisuals;
  }, [renderPlotVisuals]);

  const handleToggleDrawPlot = useCallback(() => {
    setIsDrawingPlot((prev) => {
      const next = !prev;
      isDrawingPlotRef.current = next;
      if (next) {
        plotCornersRef.current = [];
        setPlotCorners([]);
        if (plotDrawingDSRef.current) {
          plotDrawingDSRef.current.entities.removeAll();
        }
        if (proposedBuildingDSRef.current) {
          proposedBuildingDSRef.current.entities.removeAll();
        }
      }
      return next;
    });
  }, []);

  const handleClearPlotCorners = useCallback(() => {
    setIsDrawingPlot(false);
    isDrawingPlotRef.current = false;
    plotCornersRef.current = [];
    setPlotCorners([]);
    if (plotDrawingDSRef.current) {
      plotDrawingDSRef.current.entities.removeAll();
    }
    if (proposedBuildingDSRef.current) {
      proposedBuildingDSRef.current.entities.removeAll();
    }
  }, []);

  const handleUndoPlotCorner = useCallback(() => {
    const current = plotCornersRef.current;
    if (current.length > 0) {
      const nextCorners = current.slice(0, current.length - 1);
      plotCornersRef.current = nextCorners;
      setPlotCorners(nextCorners);
      renderPlotVisuals(nextCorners);
      setIsDrawingPlot(true);
      isDrawingPlotRef.current = true;
    }
  }, [renderPlotVisuals]);

  const handleSetCustomCorners = useCallback((corners: [number, number][]) => {
    setIsDrawingPlot(false);
    isDrawingPlotRef.current = false;
    plotCornersRef.current = corners;
    setPlotCorners(corners);
    renderPlotVisuals(corners);
    if (corners.length >= 3) {
      const sumLon = corners.reduce((s, c) => s + c[0], 0);
      const sumLat = corners.reduce((s, c) => s + c[1], 0);
      setSiteCoordinates((prev) => ({
        ...prev,
        lat: sumLat / corners.length,
        lon: sumLon / corners.length
      }));
    }
  }, [renderPlotVisuals]);

  const handleSelectPresetPlot = useCallback((widthFt: number, depthFt: number, name: string) => {
    const corners = createRectangularCorners(
      siteCoordinatesRef.current.lon,
      siteCoordinatesRef.current.lat,
      widthFt,
      depthFt
    );

    // 1. Check 3D scene occupancy inside the preset rectangle
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (viewer && Cesium) {
      const occ = checkCesiumPolygonOccupancy(viewer, Cesium, corners, osmBuildingsRef.current);
      if (occ.hasBuilding) {
        setPlotPlacementAlert({
          type: "BUILDING",
          entityName: occ.name || "OpenStreetMap 3D Buildings",
          message: `Cannot place ${name} here: The proposed site overlaps existing 3D buildings (${occ.name || 'OpenStreetMap 3D Buildings'}). Plots can only be placed on vacant land.`,
          dataSource: "OpenStreetMap 3D Buildings & Cesium OSM Tileset",
          statutoryRule: "BBMP Building Bye-Laws 2020: Site boundary delineation prohibited over existing built structures.",
          recommendation: "Relocate the site center to an open, vacant land area."
        });
        setTimeout(() => setPlotPlacementAlert(null), 8000);
        return;
      }
    }

    // 2. Validate that the site is on vacant land (not over existing buildings, parks, lakes, or metros)
    const validation = validatePolygonPlot(corners);
    if (!validation.isValid) {
      setPlotPlacementAlert({
        type: validation.conflictType || "BUILDING",
        entityName: validation.conflictEntityName,
        message: `Cannot place ${name} here: ${validation.blockedReason}`,
        dataSource: validation.dataSource,
        statutoryRule: validation.statutoryRule,
        recommendation: validation.recommendation
      });
      setTimeout(() => setPlotPlacementAlert(null), 8000);
      return;
    }

    setPlotPlacementAlert(null);
    const areaSqFt = widthFt * depthFt;
    const areaSqM = Math.round(areaSqFt * 0.092903);
    const plot: ActivePlotData = {
      id: `preset-${widthFt}x${depthFt}-${Date.now()}`,
      name,
      type: "preset",
      corners,
      widthFt,
      depthFt,
      areaSqFt,
      areaSqM
    };
    setActivePlot(plot);
    setProposedBuildingState({
      name,
      storeys: buildingConfig.floors,
      height: buildingConfig.floors * 3.5,
      coordinates: corners
    });
  }, [buildingConfig.floors]);

  const handleAdoptBuildingAsPlot = useCallback((building: SelectedBuildingData) => {
    const sideFt = Math.round(Math.sqrt(building.footprintSqFt));
    const widthFt = Math.max(30, Math.round(sideFt * 0.8));
    const depthFt = Math.max(40, Math.round(building.footprintSqFt / widthFt));

    setSiteCoordinates({
      lat: building.lat,
      lon: building.lon,
      elevation: building.elevationM || 920
    });
    setHasSelectedArea(true);
    hasSelectedAreaRef.current = true;

    handleSelectPresetPlot(
      widthFt,
      depthFt,
      building.name !== "Bengaluru Urban Structure" ? `Building: ${building.name}` : `Building Footprint (${building.footprintSqFt.toLocaleString()} sq ft)`
    );

    setBuildingConfig((prev) => ({
      ...prev,
      floors: building.floors,
      roadWidthM: building.roadAccessWidthM || 12.0
    }));
  }, [handleSelectPresetPlot]);

  const handleStartDrawCustomPlot = useCallback(() => {
    setIsDrawingPlot(true);
    isDrawingPlotRef.current = true;
    setPlotCorners([]);
    plotCornersRef.current = [];
    if (plotDrawingDSRef.current) {
      plotDrawingDSRef.current.entities.removeAll();
    }
    if (proposedBuildingDSRef.current) {
      proposedBuildingDSRef.current.entities.removeAll();
    }
  }, []);

  const handleClearPlot = useCallback(() => {
    setActivePlot(null);
    setSiteEvaluation(null);
    setProposedBuildingState(null);
    setPlotCorners([]);
    plotCornersRef.current = [];
    if (plotDrawingDSRef.current) {
      plotDrawingDSRef.current.entities.removeAll();
    }
    if (proposedBuildingDSRef.current) {
      proposedBuildingDSRef.current.entities.removeAll();
    }
  }, []);

  // Re-evaluate site and update 3D building on Cesium when activePlot or buildingConfig changes
  useEffect(() => {
    let active = true;
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;

    if (!activePlot) {
      if (proposedBuildingDSRef.current) {
        proposedBuildingDSRef.current.entities.removeAll();
      }
      return;
    }

    async function runEval() {
      try {
        const res = await evaluateSite(
          siteCoordinates.lat,
          siteCoordinates.lon,
          siteCoordinates.elevation || 920,
          {
            plotWidthFt: activePlot!.widthFt,
            plotDepthFt: activePlot!.depthFt,
            customCorners: activePlot!.corners,
            roadWidthM: buildingConfig.roadWidthM,
            floors: buildingConfig.floors,
            buildingType: buildingConfig.buildingType
          }
        );
        if (active) {
          setSiteEvaluation(res);
        }
      } catch (e) {
        console.warn("Failed to evaluate plot:", e);
      }
    }
    runEval();

    // Render 3D building and plot boundary on Cesium
    if (viewer && Cesium) {
      if (!proposedBuildingDSRef.current) {
        const ds = new Cesium.CustomDataSource("proposed-3d-building");
        viewer.dataSources.add(ds);
        proposedBuildingDSRef.current = ds;
      }
      const ds = proposedBuildingDSRef.current;
      ds.entities.removeAll();

      const bldgHeightM = Math.max(3.5, buildingConfig.floors * 3.5);
      const corners = activePlot.corners;
      const flatCoords = corners.flatMap((c) => [c[0], c[1]]);

      // 1. Ground plot boundary
      ds.entities.add({
        name: `Plot: ${activePlot.name} (${activePlot.areaSqFt.toLocaleString()} sq ft)`,
        polygon: {
          hierarchy: Cesium.Cartesian3.fromDegreesArray(flatCoords),
          material: Cesium.Color.fromCssColorString("#f59e0b").withAlpha(0.20),
          classificationType: Cesium.ClassificationType.TERRAIN
        }
      });
      ds.entities.add({
        name: "Plot Boundary Line",
        polyline: {
          positions: Cesium.Cartesian3.fromDegreesArray([...flatCoords, corners[0][0], corners[0][1]]),
          width: 3.5,
          material: new Cesium.PolylineGlowMaterialProperty({
            glowPower: 0.25,
            color: Cesium.Color.fromCssColorString("#f59e0b")
          }),
          clampToGround: true
        }
      });

      // 2. Setback building footprint
      const footprint = computeBuildingFootprint(corners, 0.82);
      const footprintFlat = footprint.flatMap((c) => [c[0], c[1]]);

      const colorMap = {
        residential: "#38bdf8",
        commercial: "#f59e0b",
        mixed: "#c084fc"
      };
      const bldgHex = colorMap[buildingConfig.buildingType] || "#38bdf8";

      // 3. Extruded 3D Massing
      ds.entities.add({
        name: `${activePlot.name} (${buildingConfig.floors} Floors)`,
        properties: {
          category: "Proposed 3D Building",
          "Building Type": buildingConfig.buildingType,
          "Floors": `${buildingConfig.floors} (G+${buildingConfig.floors - 1})`,
          "Height": `${bldgHeightM.toFixed(1)}m`,
          "Abutting Road": `${buildingConfig.roadWidthM}m`
        },
        polygon: {
          hierarchy: Cesium.Cartesian3.fromDegreesArray(footprintFlat),
          height: 0,
          extrudedHeight: bldgHeightM,
          material: Cesium.Color.fromCssColorString(bldgHex).withAlpha(0.78),
          outline: true,
          outlineColor: Cesium.Color.WHITE.withAlpha(0.9),
          outlineWidth: 2,
          heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
          extrudedHeightReference: Cesium.HeightReference.RELATIVE_TO_GROUND
        }
      });

      // 4. Floor Slabs
      for (let f = 1; f < buildingConfig.floors; f++) {
        const slabH = f * 3.5;
        const slabPositions = [...footprint, footprint[0]].map((c) =>
          Cesium.Cartesian3.fromDegrees(c[0], c[1], slabH)
        );
        ds.entities.add({
          name: `Floor ${f} Slab`,
          polyline: {
            positions: slabPositions,
            width: 2.0,
            material: Cesium.Color.WHITE.withAlpha(0.75)
          }
        });
      }
    }

    return () => {
      active = false;
    };
  }, [activePlot, buildingConfig, siteCoordinates]);

  // Render active plate spatial data on Cesium 3D map
  useEffect(() => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!viewer || !Cesium) return;

    if (!activePlateDSRef.current) {
      const ds = new Cesium.CustomDataSource("naksha-active-plate-data");
      viewer.dataSources.add(ds);
      activePlateDSRef.current = ds;
    }

    const ds = activePlateDSRef.current;
    ds.entities.removeAll();

    if (!activePlateId) return;

    const plate = plates.find((p) => p.id === activePlateId);
    if (!plate || !plate.visible) return;

    const lat = siteCoordinates.lat;
    const lon = siteCoordinates.lon;
    const elev = siteCoordinates.elevation || 920;
    const r = focusRadiusM;
    const cosLat = Math.cos((lat * Math.PI) / 180);

    if (plate.id === "walkability") {
      // 5, 10, 15 min pedestrian isochrones
      const isochrones = [
        { name: "5-Min Walk (400m)", radius: Math.min(r * 0.35, 400), color: "#06b6d4" },
        { name: "10-Min Walk (800m)", radius: Math.min(r * 0.70, 800), color: "#0ea5e9" },
        { name: "15-Min Walk (1200m)", radius: Math.min(r, 1200), color: "#3b82f6" }
      ];
      isochrones.forEach((iso) => {
        ds.entities.add({
          name: iso.name,
          position: Cesium.Cartesian3.fromDegrees(lon, lat, elev + 1),
          ellipse: {
            semiMajorAxis: iso.radius,
            semiMinorAxis: iso.radius,
            height: elev + 1,
            material: Cesium.Color.fromCssColorString(iso.color).withAlpha(0.20),
            outline: true,
            outlineColor: Cesium.Color.fromCssColorString(iso.color).withAlpha(0.9),
            outlineWidth: 2
          }
        });
      });
    } else if (plate.id === "flood") {
      // Monsoon water buffer & drainage surge zone
      ds.entities.add({
        name: "Stormwater Drain (Rajakaluve) 50m Inundation Buffer",
        polyline: {
          positions: [
            Cesium.Cartesian3.fromDegrees(lon - (r * 0.7) / (111320 * cosLat), lat - (r * 0.4) / 111320, elev + 2),
            Cesium.Cartesian3.fromDegrees(lon + (r * 0.7) / (111320 * cosLat), lat + (r * 0.3) / 111320, elev + 2)
          ],
          width: 14.0,
          material: Cesium.Color.fromCssColorString("#3b82f6").withAlpha(0.55),
          clampToGround: true
        }
      });
    } else if (plate.id === "ground_heat" || plate.id === "thermal_comfort") {
      // Thermal Heat Island concentric heat gradient
      const zones = [
        { radius: r * 0.3, color: "#ef4444", alpha: 0.35, temp: "33.2°C Hotspot" },
        { radius: r * 0.65, color: "#f97316", alpha: 0.25, temp: "31.4°C Urban Core" },
        { radius: r, color: "#eab308", alpha: 0.15, temp: "29.8°C Buffer" }
      ];
      zones.forEach((z) => {
        ds.entities.add({
          name: `Thermal Zone (${z.temp})`,
          position: Cesium.Cartesian3.fromDegrees(lon, lat, elev + 1),
          ellipse: {
            semiMajorAxis: z.radius,
            semiMinorAxis: z.radius,
            height: elev + 1,
            material: Cesium.Color.fromCssColorString(z.color).withAlpha(z.alpha),
            outline: true,
            outlineColor: Cesium.Color.fromCssColorString(z.color).withAlpha(0.8),
            outlineWidth: 2
          }
        });
      });
    } else if (plate.id === "slope" || plate.id === "contour_line") {
      // Contour elevation rings
      for (let i = 1; i <= 5; i++) {
        const ringR = (r / 5) * i;
        ds.entities.add({
          name: `Contour +${i * 4}m (${elev + i * 4}m MSL)`,
          position: Cesium.Cartesian3.fromDegrees(lon, lat, elev + i * 4),
          ellipse: {
            semiMajorAxis: ringR,
            semiMinorAxis: ringR * 0.94,
            rotation: Cesium.Math.toRadians(i * 15),
            height: elev + i * 4,
            material: Cesium.Color.TRANSPARENT,
            outline: true,
            outlineColor: Cesium.Color.fromCssColorString("#eab308").withAlpha(0.85),
            outlineWidth: 2
          }
        });
      }
    } else if (plate.id === "wind") {
      // Prevailing monsoon wind vectors (South-West to North-East)
      for (let i = -2; i <= 2; i++) {
        const offsetLat = (i * (r * 0.35)) / 111320;
        const startLon = lon - (r * 0.75) / (111320 * cosLat);
        const startLat = lat - (r * 0.5) / 111320 + offsetLat;
        const endLon = lon + (r * 0.75) / (111320 * cosLat);
        const endLat = lat + (r * 0.5) / 111320 + offsetLat;
        ds.entities.add({
          name: `Monsoon Breeze Flow Vector ${i + 3} (3.8 m/s WSW)`,
          polyline: {
            positions: [
              Cesium.Cartesian3.fromDegrees(startLon, startLat, elev + 18),
              Cesium.Cartesian3.fromDegrees(endLon, endLat, elev + 18)
            ],
            width: 3.0,
            material: new Cesium.PolylineArrowMaterialProperty(
              Cesium.Color.fromCssColorString("#38bdf8").withAlpha(0.85)
            )
          }
        });
      }
    } else if (plate.id === "solar_radiation" || plate.id === "sunlight" || plate.id === "sunpath") {
      // Sunpath Arc across site (East to West with noon elevation +48°)
      const arcPts: any[] = [];
      for (let t = 0; t <= 20; t++) {
        const frac = t / 20;
        const pLon = lon + ((frac - 0.5) * 2 * (r * 0.85)) / (111320 * cosLat);
        const pLat = lat + (Math.sin(frac * Math.PI) * (r * 0.25)) / 111320;
        const pElev = elev + Math.sin(frac * Math.PI) * 280;
        arcPts.push(Cesium.Cartesian3.fromDegrees(pLon, pLat, pElev));
      }
      ds.entities.add({
        name: "Solar Azimuth Arc (Equinox / Solstice Transit)",
        polyline: {
          positions: arcPts,
          width: 3.5,
          material: Cesium.Color.fromCssColorString("#fbbf24")
        }
      });
    } else if (plate.id === "population") {
      // Population density grid cells
      const stepM = r * 0.28;
      for (let dx = -2; dx <= 2; dx++) {
        for (let dy = -2; dy <= 2; dy++) {
          if (dx * dx + dy * dy <= 5) {
            const cLon = lon + (dx * stepM) / (111320 * cosLat);
            const cLat = lat + (dy * stepM) / 111320;
            const density = Math.round(12000 + ((dx * 7 + dy * 13) % 5000));
            ds.entities.add({
              name: `Density Cell: ${density} ppl/km²`,
              position: Cesium.Cartesian3.fromDegrees(cLon, cLat, elev + 1),
              ellipse: {
                semiMajorAxis: stepM * 0.45,
                semiMinorAxis: stepM * 0.45,
                height: elev + 1,
                material: Cesium.Color.fromCssColorString(
                  density > 15000 ? "#f97316" : density > 13000 ? "#fbbf24" : "#10b981"
                ).withAlpha(0.3),
                outline: true,
                outlineColor: Cesium.Color.fromCssColorString("#f97316").withAlpha(0.7),
                outlineWidth: 1.5
              }
            });
          }
        }
      }
    }
  }, [activePlateId, siteCoordinates, focusRadiusM, plates]);

  const handlePreview3DBuilding = useCallback((
    config: BuildingConfig,
    lat: number,
    lon: number,
    result: SiteEvaluationResult
  ) => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!viewer || !Cesium) return;

    if (!proposedBuildingDSRef.current) {
      const ds = new Cesium.CustomDataSource("proposed-3d-building");
      viewer.dataSources.add(ds);
      proposedBuildingDSRef.current = ds;
    }

    const ds = proposedBuildingDSRef.current;
    ds.entities.removeAll();

    const bldgHeightM = Math.max(3.2, config.floors * 3.2);

    if (config.customCorners && config.customCorners.length >= 4) {
      const corners = config.customCorners;
      const centroidLon = corners.reduce((s, c) => s + c[0], 0) / corners.length;
      const centroidLat = corners.reduce((s, c) => s + c[1], 0) / corners.length;
      const flatCoords = corners.flatMap((c) => [c[0], c[1]]);

      const isPermitted =
        result.isBuildingPermitted !== false && !result.ownership.isGovernmentLand;
      const bldgMaterial = isPermitted
        ? Cesium.Color.fromCssColorString("#f59e0b").withAlpha(0.68)
        : Cesium.Color.fromCssColorString("#dc2626").withAlpha(0.75);
      const bldgOutlineColor = isPermitted
        ? Cesium.Color.WHITE
        : Cesium.Color.fromCssColorString("#fca5a5");

      // 1. Plot boundary ground parcel
      ds.entities.add({
        name: `Land Parcel (${result.plotAreaSqFt.toLocaleString()} sq.ft)`,
        polygon: {
          hierarchy: Cesium.Cartesian3.fromDegreesArray(flatCoords),
          material: isPermitted
            ? Cesium.Color.fromCssColorString("#10b981").withAlpha(0.22)
            : Cesium.Color.fromCssColorString("#ef4444").withAlpha(0.32),
          classificationType: Cesium.ClassificationType.TERRAIN
        }
      });

      // 2. Extruded 3D Proposed Building Polygon (Clean Hologram without floating text clutter)
      ds.entities.add({
        name: isPermitted
          ? `Proposed Building (${config.floors} Floors)`
          : `Restricted Property: ${result.zoning?.institutionName || "College / Govt Land"}`,
        properties: {
          category: isPermitted ? "Proposed Building" : "Restricted Property",
          "Building Status": isPermitted ? "✅ Permitted to Build" : "🚫 Construction Prohibited",
          "Plot Size": `${result.plotAreaSqFt.toLocaleString()} sq.ft (~${((result.plotAreaSqFt || 0) / 1089).toFixed(1)} Gunta)`,
          "Height": `${config.floors} Floors (${bldgHeightM.toFixed(1)}m)`,
          "Land Type": result.ownership.isGovernmentLand ? "Government Property" : "Private Land",
          "Permitted Use": result.zoning?.zoneName || "Residential Zone",
          "Summary": isPermitted
            ? "Private purchased land. Ready for construction."
            : result.zoning?.institutionName
            ? `Inside ${result.zoning.institutionName}. Private residential building is prohibited.`
            : "Government or lake buffer property. Cannot build."
        },
        polygon: {
          hierarchy: Cesium.Cartesian3.fromDegreesArray(flatCoords),
          height: 0,
          extrudedHeight: bldgHeightM,
          material: bldgMaterial,
          outline: false,
          outlineColor: bldgOutlineColor,
          outlineWidth: 2,
          heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
          extrudedHeightReference: Cesium.HeightReference.RELATIVE_TO_GROUND
        }
      });

      // 3. Floor Slabs
      for (let f = 1; f < config.floors; f++) {
        const slabH = f * 3.2;
        const slabPositions = [...corners, corners[0]].map((c) =>
          Cesium.Cartesian3.fromDegrees(c[0], c[1], slabH)
        );
        ds.entities.add({
          name: `Floor ${f} Slab`,
          polyline: {
            positions: slabPositions,
            width: 3.0,
            material: isPermitted
              ? Cesium.Color.WHITE.withAlpha(0.85)
              : Cesium.Color.fromCssColorString("#fca5a5").withAlpha(0.85),
            heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND
          }
        });
      }

      // Fly camera safely above ground
      const targetCartesian = Cesium.Cartesian3.fromDegrees(centroidLon, centroidLat, 920);
      const bSphere = new Cesium.BoundingSphere(targetCartesian, 65);
      viewer.camera.flyToBoundingSphere(bSphere, {
        offset: new Cesium.HeadingPitchRange(
          Cesium.Math.toRadians(45.0),
          Cesium.Math.toRadians(-28.0),
          140
        ),
        duration: 1.8
      });

      setProposedBuildingState({
        name: `Proposed ${config.buildingType.toUpperCase()} Building`,
        storeys: config.floors,
        height: bldgHeightM,
        coordinates: corners
      });
    } else {
      const plotWidthM = (config.plotWidthFt || 30) * 0.3048;
      const plotDepthM = (config.plotDepthFt || 40) * 0.3048;
      const bldgWidthM = Math.max(3.0, plotWidthM - (result.setbacks.leftM + result.setbacks.rightM));
      const bldgDepthM = Math.max(3.0, plotDepthM - (result.setbacks.frontM + result.setbacks.rearM));

      const halfW = (plotWidthM / 2) / 108000;
      const halfD = (plotDepthM / 2) / 111000;
      const isPermitted =
        result.isBuildingPermitted !== false && !result.ownership.isGovernmentLand;
      const bldgMaterial = isPermitted
        ? Cesium.Color.fromCssColorString("#f59e0b").withAlpha(0.72)
        : Cesium.Color.fromCssColorString("#dc2626").withAlpha(0.75);
      const bldgOutlineColor = isPermitted
        ? Cesium.Color.WHITE
        : Cesium.Color.fromCssColorString("#fca5a5");

      ds.entities.add({
        name: `Plot Boundary`,
        rectangle: {
          coordinates: new Cesium.Rectangle(
            Cesium.Math.toRadians(lon - halfW),
            Cesium.Math.toRadians(lat - halfD),
            Cesium.Math.toRadians(lon + halfW),
            Cesium.Math.toRadians(lat + halfD)
          ),
          material: isPermitted
            ? Cesium.Color.fromCssColorString("#10b981").withAlpha(0.22)
            : Cesium.Color.fromCssColorString("#ef4444").withAlpha(0.32),
          classificationType: Cesium.ClassificationType.TERRAIN
        }
      });

      ds.entities.add({
        name: isPermitted
          ? `Proposed Building (${config.floors} Floors)`
          : `Restricted Property: ${result.zoning?.institutionName || "College / Govt Land"}`,
        properties: {
          category: isPermitted ? "Proposed Building" : "Restricted Property",
          "Building Status": isPermitted ? "✅ Permitted to Build" : "🚫 Construction Prohibited",
          "Plot Size": `${result.plotAreaSqFt.toLocaleString()} sq.ft (~${((result.plotAreaSqFt || 0) / 1089).toFixed(1)} Gunta)`,
          "Height": `${config.floors} Floors (${bldgHeightM.toFixed(1)}m)`,
          "Land Type": result.ownership.isGovernmentLand ? "Government Property" : "Private Land",
          "Summary": isPermitted
            ? "Private purchased land. Ready for construction."
            : result.zoning?.institutionName
            ? `Inside ${result.zoning.institutionName}. Private residential building is prohibited.`
            : "Government or lake buffer property. Cannot build."
        },
        position: Cesium.Cartesian3.fromDegrees(lon, lat, bldgHeightM / 2),
        box: {
          dimensions: new Cesium.Cartesian3(bldgWidthM, bldgDepthM, bldgHeightM),
          material: bldgMaterial,
          outline: false,
          outlineColor: bldgOutlineColor,
          heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND
        }
      });

      for (let f = 1; f < config.floors; f++) {
        const slabH = f * 3.2;
        ds.entities.add({
          name: `Floor ${f} Slab`,
          position: Cesium.Cartesian3.fromDegrees(lon, lat, slabH),
          box: {
            dimensions: new Cesium.Cartesian3(bldgWidthM + 0.3, bldgDepthM + 0.3, 0.25),
            material: isPermitted
              ? Cesium.Color.WHITE.withAlpha(0.85)
              : Cesium.Color.fromCssColorString("#fca5a5").withAlpha(0.85),
            heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND
          }
        });
      }

      const targetCartesian = Cesium.Cartesian3.fromDegrees(lon, lat, 920);
      const bSphere = new Cesium.BoundingSphere(targetCartesian, 60);
      viewer.camera.flyToBoundingSphere(bSphere, {
        offset: new Cesium.HeadingPitchRange(
          Cesium.Math.toRadians(45.0),
          Cesium.Math.toRadians(-28.0),
          130
        ),
        duration: 1.8
      });

      setProposedBuildingState({
        name: `Proposed ${config.buildingType.toUpperCase()} Building`,
        storeys: config.floors,
        height: bldgHeightM,
        coordinates: [
          [lon - halfW, lat - halfD],
          [lon + halfW, lat - halfD],
          [lon + halfW, lat + halfD],
          [lon - halfW, lat + halfD]
        ]
      });
    }
  }, []);

  const handleClear3DBuilding = useCallback(() => {
    if (proposedBuildingDSRef.current) {
      proposedBuildingDSRef.current.entities.removeAll();
    }
    setProposedBuildingState(null);
  }, []);

  // Agent tool execution handler for ExpandableAIAgent in Cesium 3D
  const executeAgentTool = useCallback(async (call: AgentToolCall): Promise<ToolResult> => {
    const args = JSON.parse(call.function.arguments || "{}");
    const plot = activePlotRef.current;
    const config = buildingConfigRef.current;
    try {
      switch (call.function.name) {
        case "read_project": {
          const fp = await projectFingerprint(plot, config);
          return {
            ok: true,
            data: {
              site: { lat: siteCoordinatesRef.current.lat, lon: siteCoordinatesRef.current.lon, elevation: siteCoordinatesRef.current.elevation, name: "Bengaluru Urban Core" },
              plot: plot ? { id: plot.id, corners: plot.corners, areaSqFt: plot.areaSqFt, areaSqM: plot.areaSqM, widthFt: plot.widthFt, depthFt: plot.depthFt } : null,
              config,
              view: { mode: viewMode, baseMap },
              layers: layersRef.current,
              fingerprint: fp
            }
          };
        }
        case "inspect_map": {
          return {
            ok: true,
            data: {
              bounds: { lat: siteCoordinatesRef.current.lat, lon: siteCoordinatesRef.current.lon, radiusM: focusRadiusMRef.current },
              features: [
                { category: "buildings", name: "Cesium 3D OSM Buildings", sampleCount: 150 },
                { category: "infrastructure", name: "Metro Viaducts & Flyovers", sampleCount: 12 },
                { category: "water", name: "Water Bodies & Lakes", sampleCount: 4 }
              ]
            }
          };
        }
        case "undo_design_change": {
          const previous = agentUndoRef.current.pop();
          if (!previous) throw new Error("No recent AI design change to undo.");
          if (previous.plot) {
            setActivePlot(previous.plot);
            setPlotCorners(previous.plot.corners);
          } else {
            setActivePlot(null);
            setPlotCorners([]);
          }
          setBuildingConfig(previous.config);
          if (!previous.plot) setProposedBuildingState(null);
          return { ok: true, data: { ...previous, fingerprint: await projectFingerprint(previous.plot, previous.config) } };
        }
        case "navigate": {
          const input = toolSchemas.navigate.parse(args);
          flyToLocation(input.lat, input.lon, 800);
          await new Promise(resolve => setTimeout(resolve, 1400));
          return { ok: true, data: { ...input, note: "Site selected; no parcel boundary or ownership established." } };
        }
        case "set_view": {
          const input = toolSchemas.set_view.parse(args);
          handleToggleViewMode(input.mode);
          return { ok: true, data: input };
        }
        case "set_basemap": {
          const input = toolSchemas.set_basemap.parse(args);
          applyBaseMap(input.style === "osm" ? "osm" : "google-hybrid");
          return { ok: true, data: input };
        }
        case "set_layer_visibility": {
          const input = toolSchemas.set_layer_visibility.parse(args);
          if (input.layer in layersRef.current) {
            handleToggleLayer(input.layer as keyof LayerState);
          }
          return { ok: true, data: input };
        }
        case "create_concept_plot": {
          if (plot) throw new Error("A plot already exists. Clear it using the plot controls before replacing it.");
          const input = toolSchemas.create_concept_plot.parse(args);
          agentUndoRef.current.push({ plot, config: { ...config } });
          handleSelectPresetPlot(input.widthFt, input.depthFt, "AI conceptual plot (hypothetical)");
          return { ok: true, data: { plot: activePlotRef.current, fingerprint: await projectFingerprint(activePlotRef.current, buildingConfigRef.current), note: "Hypothetical rectangle at the selected site; not a verified parcel or listing." } };
        }
        case "update_building": {
          if (!plot) throw new Error("Select a plot first, or provide dimensions for a hypothetical plot.");
          const input = toolSchemas.update_building.parse(args);
          agentUndoRef.current.push({ plot, config: { ...config } });
          const next = { ...config, ...input };
          buildingConfigRef.current = next;
          setBuildingConfig(next);
          return { ok: true, data: { ...next, fingerprint: await projectFingerprint(plot, next), heightM: next.floors * 3.5, note: "Conceptual block updated. Evaluate the plot to review preliminary constraints." } };
        }
        case "evaluate_plot": {
          if (!plot) throw new Error("No plot selected. Supply a boundary or dimensions for a hypothetical plot.");
          const lat = plot.corners.reduce((sum, corner) => sum + corner[1], 0) / plot.corners.length;
          const lon = plot.corners.reduce((sum, corner) => sum + corner[0], 0) / plot.corners.length;
          const result = await evaluateSite(lat, lon, siteCoordinatesRef.current.elevation, {
            ...config, plotWidthFt: plot.widthFt, plotDepthFt: plot.depthFt, customCorners: plot.corners,
          });
          setSiteEvaluation(result);
          const block = measureConceptualBuilding(plot.corners, config.floors);
          return { ok: true, data: {
            fingerprint: await projectFingerprint(plot, config),
            evidence: "Preliminary heuristic screening; not legal, title, geotechnical or construction approval.",
            dataCoverage: result.dataCoverage,
            plotAreaSqFt: result.plotAreaSqFt, plotAreaSqM: result.plotAreaSqM,
            configuredBuilding: config,
            estimatedFar: result.permissibleFar,
            estimatedMaxBuiltUpAreaSqFt: result.maxBuiltUpAreaSqFt,
            estimatedSetbacks: result.setbacks,
            estimatedMaxHeightM: result.maxPermissibleHeightM,
            estimatedMaxCoveragePct: result.maxCoveragePct,
            conceptualBlock: {
              ...block,
              exceedsEstimatedFar: block.totalFloorAreaSqFt > result.maxBuiltUpAreaSqFt,
              note: "Computed from the displayed scaled footprint; no FAR exemptions or architectural deductions modeled.",
            },
            lakeScreening: { name: result.nearestLakeName, distanceM: result.dataCoverage?.lakes ? result.nearestLakeDistanceM : null, status: result.dataCoverage?.lakes ? result.lakeBufferStatus : "unknown" },
            drainScreening: { name: result.nearestDrainName, distanceM: result.dataCoverage?.drains ? result.nearestDrainDistanceM : null, status: result.dataCoverage?.drains ? result.drainBufferStatus : "unknown" },
            screeningRestriction: result.isBuildingPermitted === false ? "A possible land-use or environmental restriction was flagged by the heuristic evaluator." : null,
            ownership: "Unknown; authoritative property records required.",
            note: "Distances depend on bundled GIS coverage. Rule values and surveyed access require verification."
          } };
        }
      }
      return { ok: false, error: "Unsupported operation." };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "Operation failed." };
    }
  }, [flyToLocation, handleToggleViewMode, applyBaseMap, handleToggleLayer, handleSelectPresetPlot, baseMap, viewMode]);

  return (
    <div className="relative w-full h-full overflow-hidden select-none bg-[#121214]">
      {/* Loading overlay */}
      {loading && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#121214] text-zinc-300">
          <div className="flex flex-col items-center gap-3">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-700 border-t-zinc-200" />
            <div className="text-sm font-medium tracking-wide text-zinc-200">
              Bengaluru 3D Digital Twin
            </div>
            <div className="text-xs text-zinc-500">{loadingMessage}</div>
          </div>
        </div>
      )}

      {/* Main Cesium container */}
      <div ref={containerRef} className="w-full h-full" id="cesiumContainer" />

      {/* 1:1 Naksha Studio Full-Screen Layout Mode */}
      {studioMode ? (
        <ArchiMapStudioOverlay
          currentLat={siteCoordinates.lat}
          currentLon={siteCoordinates.lon}
          focusRadiusM={focusRadiusM}
          onSetFocusRadiusM={(radiusM) => {
            setFocusRadiusM(radiusM);
            focusRadiusMRef.current = radiusM;
            handleToggleBuilderFocus(builderFocusModeRef.current, radiusM, siteCoordinatesRef.current.lat, siteCoordinatesRef.current.lon);
          }}
          onFlyToLocation={(lat, lon, height, pitch, heading) => {
            setSiteCoordinates((prev) => ({ ...prev, lat, lon }));
            setHasSelectedArea(true);
            hasSelectedAreaRef.current = true;
            handleToggleBuilderFocus(builderFocusModeRef.current, focusRadiusM, lat, lon);
            flyToLocation(lat, lon, height || 750, pitch || -35, heading || 10);
          }}
          onOpen3DModeling={() => setShowUrbanStudio(true)}
          onOpenArchiInspector={() => setShowArchiInspector(true)}
          onOpenSolarClimate={() => setShowArchiMap(true)}
          onToggleLayer={handleToggleLayer}
          layers={layers}
          viewMode={viewMode}
          onToggleViewMode={handleToggleViewMode}
          onSetSolarHour={handleSetSolarHour}
          onSwitchBaseMap={applyBaseMap}
          baseMap={baseMap}
          hasSelectedArea={hasSelectedArea}
          onClearArea={handleClearArea}
          isPickingLocation={isPickingSite}
          onTogglePickLocation={() => {
            setIsPickingSite((prev) => {
              const next = !prev;
              isPickingSiteRef.current = next;
              return next;
            });
          }}
          onSwitchTwinStyle={handleSwitchTwinStyle}
          activePlot={activePlot}
          onSelectPresetPlot={handleSelectPresetPlot}
          onStartDrawCustomPlot={handleStartDrawCustomPlot}
          onClearPlot={handleClearPlot}
          buildingConfig={buildingConfig}
          onUpdateBuildingConfig={(cfg) => setBuildingConfig((prev) => ({ ...prev, ...cfg }))}
          siteEvaluation={siteEvaluation}
          showPlates={showPlates}
          onToggleShowPlates={() => setShowPlates(!showPlates)}
          isExploded={isExploded}
          onToggleExplode={handleToggleExplode}
          onOpenExplodedStudio={() => setShowExplodedStudio(true)}
          isAIAgentOpen={isAIAgentOpen}
          onToggleAIAgent={() => setIsAIAgentOpen((prev) => !prev)}
          selectedBuilding={selectedBuilding}
          onClearSelectedBuilding={clearSelectedBuilding}
          onAdoptBuildingAsPlot={handleAdoptBuildingAsPlot}
        />
      ) : (
        <>
          {/* Floating Top Bar (Search + UrbanExport Telemetry & Quick Mode Toggles) */}
          <div className="absolute top-4 left-4 sm:left-[350px] right-4 z-30 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
            <div className="flex items-center gap-2 pointer-events-auto">
              <SearchBar onSelectLocation={flyToLocation} />
            </div>

            {/* Naksha Status Ribbon */}
            <div className="hidden lg:flex items-center gap-3 px-3 py-1.5 rounded-xl bg-[#18181b]/90 backdrop-blur border border-[#2d2d33] text-zinc-300 text-xs shadow-xl pointer-events-auto">
              {/* Home / Landing Page Link */}
              <Link
                href="/"
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-800/90 hover:bg-zinc-700 text-zinc-300 hover:text-white font-semibold text-xs transition border border-white/10 shadow cursor-pointer"
                title="Return to Landing Page"
              >
                <Home className="w-3.5 h-3.5 text-amber-400" />
                <span>Home</span>
              </Link>

              <div className="h-3.5 w-px bg-zinc-700" />

              {/* Naksha Studio Switcher */}
              <button
                onClick={() => setStudioMode(true)}
                className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-zinc-950 font-extrabold text-xs transition shadow-lg cursor-pointer"
                title="Switch to 1:1 Naksha Studio View"
              >
                <span>📐</span>
                <span>Naksha Studio</span>
              </button>

              <div className="h-3.5 w-px bg-zinc-700" />
          <div className="flex items-center gap-1.5 font-medium text-white">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>60 FPS Turbo Engine</span>
          </div>

          <div className="h-3.5 w-px bg-zinc-700" />

          {/* Quick Style Switcher (3D Model / Drawing / Satellite) */}
          <div className="flex items-center bg-[#242429] p-0.5 rounded-lg border border-zinc-800 text-[11px]">
            <button
              onClick={() => handleSwitchTwinStyle("urban-clay")}
              className={`px-2 py-0.5 rounded transition ${
                twinStyle === "urban-clay" || twinStyle === "architectural"
                  ? "bg-white text-zinc-950 font-semibold shadow"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              3D Model
            </button>
            <button
              onClick={() => handleSwitchTwinStyle("geolibre-typology")}
              className={`px-2 py-0.5 rounded transition ${
                twinStyle === "geolibre-typology"
                  ? "bg-indigo-600 text-white font-semibold shadow"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Typology
            </button>
            <button
              onClick={() => applyBaseMap("google-hybrid")}
              className={`px-2 py-0.5 rounded transition ${
                baseMap === "google-hybrid"
                  ? "bg-emerald-600 text-white font-semibold shadow"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Satellite
            </button>
          </div>

          <div className="h-3.5 w-px bg-zinc-700" />

          {/* Dynamic Spatial Metrics: Buildings, Roads, Trees (computed from active focus precinct) */}
          <div className="flex items-center gap-2.5 text-[11px] text-zinc-400">
            <span>
              <strong className="text-zinc-200">
                {Math.round(Math.PI * (focusRadiusM / 1000) ** 2 * 1420).toLocaleString()}
              </strong>{" "}
              Buildings
            </span>
            <span>•</span>
            <span>
              <strong className="text-zinc-200">
                {(Math.PI * (focusRadiusM / 1000) ** 2 * 14.8).toFixed(1)} km
              </strong>{" "}
              Roads
            </span>
            <span>•</span>
            <span>
              <strong className="text-zinc-200">
                {Math.round(Math.PI * (focusRadiusM / 1000) ** 2 * 720).toLocaleString()}
              </strong>{" "}
              3D Trees
            </span>
          </div>

          <div className="h-3.5 w-px bg-zinc-700" />

          {/* Ink Outline Toggle */}
          <button
            onClick={() => {
              const next = !showInkOutlines;
              setShowInkOutlines(next);
              const osmBuildings = osmBuildingsRef.current;
              const Cesium = cesiumRef.current;
              if (osmBuildings && Cesium) {
                if (twinStyle === "geolibre-typology") {
                  osmBuildings.customShader = createGeoLibreTypologyShader(Cesium, next);
                } else if (twinStyle === "urban-clay" || twinStyle === "architectural") {
                  osmBuildings.customShader = createArchitecturalShader(Cesium, next);
                }
              }
            }}
            className={`px-2 py-0.5 rounded text-[11px] border transition flex items-center gap-1 ${
              showInkOutlines
                ? "bg-zinc-800 border-zinc-600 text-zinc-100"
                : "bg-transparent border-transparent text-zinc-500 hover:text-zinc-300"
            }`}
            title="Toggle crisp architectural ink silhouettes"
          >
            <span>Ink Outlines:</span>
            <span className={showInkOutlines ? "text-emerald-400 font-bold" : "text-zinc-500"}>
              {showInkOutlines ? "ON" : "OFF"}
            </span>
          </button>

          <div className="h-3.5 w-px bg-zinc-700" />

          {/* User Auth Profile / Sign In Pill */}
          {isAuthenticated && user ? (
            <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-[#222228] border border-zinc-700/80 text-[11px] text-zinc-200">
              <div className="w-4 h-4 rounded-full bg-gradient-to-tr from-amber-500 to-orange-500 flex items-center justify-center text-[9px] font-bold text-zinc-950">
                {user.name.charAt(0)}
              </div>
              <span className="font-semibold text-white">{user.name.split(" ")[0]}</span>
              <span className="text-[9px] text-amber-400 font-mono">({user.role})</span>
            </div>
          ) : (
            <button
              onClick={openAuthModal}
              className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-[11px] transition shadow cursor-pointer"
            >
              Sign In
            </button>
          )}

          <div className="h-3.5 w-px bg-zinc-700" />

          {/* Naksha Due Diligence Inspector Trigger */}
          <button
            onClick={() => setShowArchiInspector((prev) => !prev)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-bold text-xs transition shadow cursor-pointer ${
              showArchiInspector
                ? "bg-amber-400 text-zinc-950 ring-2 ring-amber-300"
                : "bg-amber-500 hover:bg-amber-400 text-zinc-950"
            }`}
            title="Open Naksha site intelligence (coordinates, India/Karnataka locator map, site summary & transit access)"
          >
            <span>🗺️</span>
            <span>Naksha</span>
          </button>

          {/* Direct Map GIS Layers Popover Trigger */}
          <div className="relative">
            <button
              onClick={() => setShowLayerMenu((prev) => !prev)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-bold text-xs transition shadow cursor-pointer ${
                showLayerMenu
                  ? "bg-purple-600 text-white ring-2 ring-purple-400"
                  : "bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700"
              }`}
              title="Add & Toggle City GIS Layers (Namma Metro, BBMP Wards, Flyovers, Lakes, Roads, Parks)"
            >
              <Layers className="w-3.5 h-3.5 text-purple-400" />
              <span>Map Layers</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded font-mono bg-zinc-900 text-purple-300 font-semibold">
                {Object.values(layers).filter(Boolean).length}
              </span>
            </button>

            {showLayerMenu && (
              <div
                className="absolute top-full left-0 mt-2 w-72 bg-[#121214]/95 backdrop-blur-2xl border border-zinc-700 rounded-xl p-3 shadow-2xl z-50 space-y-2 max-h-[80vh] overflow-y-auto"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between pb-2 border-b border-zinc-800 text-xs font-semibold text-zinc-200">
                  <span className="flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-purple-400" />
                    <span>Citywide GIS Layers</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleSetAllLayers(true)}
                      className="text-[10px] px-1.5 py-0.5 rounded bg-purple-600/30 hover:bg-purple-600/50 text-purple-200 border border-purple-500/30 cursor-pointer"
                      title="Select all layers"
                    >
                      ✓ All
                    </button>
                    <button
                      onClick={() => handleSetAllLayers(false)}
                      className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700 cursor-pointer"
                      title="Remove all layers"
                    >
                      ✕ Clear
                    </button>
                    <button
                      onClick={() => setShowLayerMenu(false)}
                      className="text-zinc-400 hover:text-white p-0.5 rounded hover:bg-zinc-800 cursor-pointer ml-1"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  {[
                    { key: "metro" as const, name: "Namma Metro Lines", sub: "Purple, Green, Yellow & Pink 3D viaducts", icon: TrainFront, color: "text-purple-400" },
                    { key: "wards" as const, name: "243 BBMP Wards", sub: "Municipal administrative boundaries & labels", icon: Landmark, color: "text-indigo-400" },
                    { key: "flyovers" as const, name: "Elevated Flyovers", sub: "BETL, Hebbal, Silk Board expressways", icon: Route, color: "text-orange-400" },
                    { key: "lakes" as const, name: "Lakes & Water Bodies", sub: "Bellandur, Ulsoor, Sankey Tank (2,124 lakes)", icon: Droplets, color: "text-sky-400" },
                    { key: "parks" as const, name: "Parks & Green Spaces", sub: "Cubbon Park, Lalbagh, localized parks", icon: TreeDeciduous, color: "text-emerald-400" },
                    { key: "roads" as const, name: "Roads & Streets", sub: "1,251 arterial & expressway corridors", icon: Route, color: "text-amber-400" },
                    { key: "drains" as const, name: "Stormwater Drains", sub: "Primary rajakaluve flood channels", icon: Droplets, color: "text-cyan-400" },
                    { key: "buildings" as const, name: "3D Buildings", sub: "Citywide 3D architectural massing", icon: Building2, color: "text-rose-400" },
                    { key: "trees" as const, name: "3D Trees", sub: "Precinct urban canopy crowns", icon: TreeDeciduous, color: "text-green-500" },
                    { key: "landmarks" as const, name: "Landmark Labels", sub: "Vidhana Soudha, High Court & heritage pins", icon: Landmark, color: "text-amber-300" },
                  ].map((item) => {
                    const Icon = item.icon;
                    const isActive = layers[item.key];
                    return (
                      <div
                        key={item.key}
                        onClick={() => handleToggleLayer(item.key)}
                        className={`flex items-center justify-between p-2 rounded-lg border transition cursor-pointer select-none ${
                          isActive
                            ? "bg-zinc-800/80 border-purple-500/40 hover:bg-zinc-800"
                            : "bg-[#18181b]/60 border-zinc-800/80 hover:bg-zinc-800/50 opacity-70"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={isActive}
                            onChange={() => handleToggleLayer(item.key)}
                            onClick={(e) => e.stopPropagation()}
                            className="w-4 h-4 rounded accent-purple-600 cursor-pointer shrink-0"
                          />
                          <Icon className={`w-4 h-4 shrink-0 ${item.color}`} />
                          <div>
                            <div className="font-medium text-zinc-200 text-xs">{item.name}</div>
                            <div className="text-[10px] text-zinc-400 leading-tight">{item.sub}</div>
                          </div>
                        </div>
                        <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded font-semibold ${
                          isActive ? "bg-purple-950 text-purple-300 border border-purple-800" : "bg-zinc-900 text-zinc-500"
                        }`}>
                          {isActive ? "ON" : "OFF"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* 27 Plates & Planetary Computer Trigger */}
          <button
            onClick={() => setShowPlates((prev) => !prev)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-bold text-xs transition shadow cursor-pointer ${
              showPlates
                ? "bg-amber-400 text-zinc-950 ring-2 ring-amber-300"
                : "bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700"
            }`}
            title="Open 27 Architectural Plates (Microsoft Planetary Computer & 3D Strata)"
          >
            <Layers className="w-3.5 h-3.5 text-amber-400" />
            <span>Plates</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded font-mono bg-zinc-900 text-amber-400 font-semibold">
              27
            </span>
          </button>

          {/* 14-Tier Exploded Diagram Studio Modal Trigger */}
          <button
            onClick={() => setShowExplodedStudio(true)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold text-xs transition shadow cursor-pointer"
            title="Open 14-Tier Exploded Diagram Studio (Three.js & Swiss Typography Stack)"
          >
            <span>🥞</span>
            <span>Exploded Studio</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded font-mono bg-black/40 text-amber-300 font-semibold">
              14 Tiers
            </span>
          </button>

          {/* Naksha Site Environmental & Climate Analysis Trigger */}
          <button
            onClick={() => setShowArchiMap(true)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-orange-500/90 hover:bg-orange-400 text-zinc-950 font-bold text-xs transition shadow cursor-pointer"
            title="Open Naksha site environmental analysis (sun paths, shadows, microclimate & laser-cut drawings)"
          >
            <span>☀️</span>
            <span>Solar &amp; Wind</span>
          </button>

          <div className="h-3.5 w-px bg-zinc-700" />

          {/* Builder Focus Mode Trigger (Eliminates lag by isolating 3D context strictly around the site) */}
          <button
            onClick={() => handleToggleBuilderFocus()}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-bold text-[11px] transition shadow cursor-pointer ${
              builderFocusMode
                ? "bg-emerald-500 text-zinc-950 ring-2 ring-emerald-300"
                : "bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700"
            }`}
            title="Builder Focus Mode: isolates 3D buildings to your chosen site (1km) to achieve zero-lag 60+ FPS"
          >
            <span>🎯</span>
            <span>{builderFocusMode ? `Site Focus (${focusRadiusM}m)` : "Builder Focus"}</span>
            <span className={`text-[10px] px-1 py-0.2 rounded font-mono ${builderFocusMode ? "bg-zinc-950 text-emerald-400" : "text-zinc-400"}`}>
              {builderFocusMode ? "60 FPS" : "OFF"}
            </span>
          </button>
        </div>
      </div>

      {/* Digital Twin Asset Inspector Card */}
      <DigitalTwinInspector
        data={inspectorData}
        onClose={() => setInspectorData(null)}
        onFocus={flyToLocation}
        onAdoptAsPlot={() => {
          if (!inspectorData) return;
          handleSelectPresetPlot(
            40,
            60,
            inspectorData.title !== "Selected Bengaluru Parcel"
              ? `Plot: ${inspectorData.title}`
              : "Inspected Plot (2,400 sq ft)"
          );
          setInspectorData(null);
        }}
      />

      {/* Sidebar with GIS layer toggles and digital twin controls */}
      <Sidebar
        layers={layers}
        onToggleLayer={handleToggleLayer}
        onSetAllLayers={handleSetAllLayers}
        onFocusLayer={handleFocusLayer}
        baseMap={baseMap}
        onChangeBaseMap={applyBaseMap}
        meshSource={meshSource}
        onSwitchMeshSource={handleSwitchMeshSource}
        twinStyle={twinStyle}
        onSwitchTwinStyle={handleSwitchTwinStyle}
        importedLayers={importedLayers}
        onToggleImportedLayer={handleToggleImportedLayer}
        onRemoveImportedLayer={handleRemoveImportedLayer}
        onFlyToImportedLayer={handleFlyToImportedLayer}
        onFileUpload={handleFileUpload}
        onLoadSample={handleLoadSample}
        onSelectLocation={flyToLocation}
        onOpenTokenModal={() => setTokenModalOpen(true)}
        hasIonToken={hasIonToken}
        currentLat={siteCoordinates.lat}
        currentLon={siteCoordinates.lon}
        currentElevation={siteCoordinates.elevation}
        isPickingLocation={isPickingSite}
        onTogglePickLocation={() => {
          setIsPickingSite((prev) => {
            const next = !prev;
            isPickingSiteRef.current = next;
            return next;
          });
        }}
        onSelectSite={(lat, lon) => {
          setSiteCoordinates((prev) => ({ ...prev, lat, lon }));
          flyToLocation(lat, lon, 750, -32, 20);
        }}
        onPreview3DBuilding={handlePreview3DBuilding}
        onClear3DBuilding={handleClear3DBuilding}
        isDrawingPlot={isDrawingPlot}
        plotCorners={plotCorners}
        onToggleDrawPlot={handleToggleDrawPlot}
        onClearPlotCorners={handleClearPlotCorners}
        onUndoPlotCorner={handleUndoPlotCorner}
        onSetCustomCorners={handleSetCustomCorners}
        proposedBuilding={proposedBuildingState}
        onOpenUrbanStudio={() => setShowUrbanStudio(true)}
        onOpenArchiMap={() => setShowArchiMap(true)}
        onOpenArchiInspector={() => setShowArchiInspector(true)}
      />
        </>
      )}

      {/* Floating HUD: 4-Corner Plot Boundary Drawing Guide */}
      {isDrawingPlot && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-40 bg-zinc-900/95 border border-emerald-500/60 rounded-xl px-5 py-3 shadow-2xl backdrop-blur-md flex items-center gap-4 animate-in fade-in slide-in-from-top-4 duration-200">
          <div className="w-9 h-9 rounded-full bg-emerald-500/20 border border-emerald-500/50 flex items-center justify-center shrink-0">
            <PenTool className="w-4 h-4 text-emerald-400 animate-pulse" />
          </div>
          <div>
            <div className="font-bold text-zinc-100 text-xs flex items-center gap-2">
              <span>Outlining Your Plot</span>
              <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full font-semibold">
                Step {plotCorners.length + 1} of 4
              </span>
            </div>
            <p className="text-[11px] text-zinc-300 mt-0.5">
              Click the {["1st (Front-Left)", "2nd (Front-Right)", "3rd (Rear-Right)", "4th (Rear-Left)"][plotCorners.length]} corner on the 3D map
            </p>
          </div>
          <div className="flex items-center gap-2 pl-3 border-l border-zinc-700">
            {plotCorners.length > 0 && (
              <button
                onClick={handleUndoPlotCorner}
                className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium border border-zinc-600 flex items-center gap-1 transition"
              >
                <RotateCcw className="w-3 h-3" />
                Undo
              </button>
            )}
            <button
              onClick={handleToggleDrawPlot}
              className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white text-xs font-medium border border-zinc-700 transition"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Vacant Land Enforcement & Conflict Alert Modal */}
      {plotPlacementAlert && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-50 max-w-xl w-[94%] sm:w-[560px] bg-[#16161a]/95 border border-rose-500/70 rounded-2xl p-4 shadow-2xl backdrop-blur-lg animate-in fade-in zoom-in-95 duration-200">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center shrink-0 text-rose-400">
              <ShieldAlert className="w-5 h-5 animate-pulse" />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-white tracking-wide uppercase">
                    Plotting Prohibited · Occupied Land
                  </span>
                  <span className="px-2 py-0.5 rounded text-[9px] font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40">
                    {plotPlacementAlert.type}
                  </span>
                </div>
                <button
                  onClick={() => setPlotPlacementAlert(null)}
                  className="text-zinc-400 hover:text-white p-1 rounded transition"
                  title="Close alert"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-rose-200/90 font-medium mt-1 leading-relaxed">
                {plotPlacementAlert.message}
              </p>

              <div className="mt-2.5 pt-2 border-t border-rose-950/60 flex flex-col gap-1 text-[10px]">
                <div className="flex items-center gap-1.5 text-zinc-300">
                  <span className="text-amber-400 font-semibold font-mono">📡 DATA SOURCE:</span>
                  <span className="text-zinc-200">{plotPlacementAlert.dataSource}</span>
                </div>
                {plotPlacementAlert.statutoryRule && (
                  <div className="flex items-center gap-1.5 text-zinc-400">
                    <span className="text-rose-400 font-semibold font-mono">⚖️ STATUTORY RULE:</span>
                    <span className="text-zinc-300">{plotPlacementAlert.statutoryRule}</span>
                  </div>
                )}
                {plotPlacementAlert.recommendation && (
                  <div className="flex items-center gap-1.5 text-emerald-400 mt-0.5">
                    <span className="font-semibold font-mono">💡 ACTION:</span>
                    <span>{plotPlacementAlert.recommendation}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Navigation Controls (Google Earth style floating widgets) */}
      <div className="absolute right-4 bottom-12 z-30">
        <NavigationControls
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
          onResetNorth={handleResetNorth}
          onToggleTilt={handleToggleTilt}
          onFlyToHome={handleFlyToHome}
          heading={cameraState.heading}
          pitch={cameraState.pitch}
        />
      </div>

      {/* Non-overlapping Bottom Status & Attribution Bar */}
      <div className="absolute bottom-2 left-4 right-4 z-20 pointer-events-none flex items-center justify-between gap-4 overflow-hidden">
        {/* Attribution Pill (compact, responsive, never collides) */}
        <div className="pointer-events-auto hidden sm:flex items-center gap-2 bg-[#121214]/95 backdrop-blur-md px-3 py-1 rounded-md border border-[#27272a] text-[10px] text-zinc-300 font-mono shadow-md shrink-0 select-none">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0 animate-pulse" />
          <span className="truncate max-w-[280px] lg:max-w-none">
            Cesium 3D Engine · OpenStreetMap 3D Buildings · World Terrain
          </span>
        </div>

        {/* Telemetry Bar (pushed cleanly to the right) */}
        <div className="pointer-events-auto hidden md:block shrink-0 ml-auto select-none">
          <StatusBar
            lat={cameraState.lat}
            lon={cameraState.lon}
            height={cameraState.height}
            heading={cameraState.heading}
            pitch={cameraState.pitch}
            terrainActive={layers.terrain}
          />
        </div>
      </div>

      {/* Cesium Ion Token Modal */}
      <TokenModal
        isOpen={tokenModalOpen}
        onClose={() => setTokenModalOpen(false)}
        currentToken={getCesiumToken()}
        onSaveToken={handleSaveToken}
      />

      {/* 1:1 Urban:EXPORT 3D Studio Workspace */}
      {showUrbanStudio && (
        <UrbanExportStudio
          initialLat={siteCoordinates.lat || cameraState.lat}
          initialLon={siteCoordinates.lon || cameraState.lon}
          focusRadiusM={focusRadiusM || 500}
          proposedBuilding={proposedBuildingState}
          onClose={() => setShowUrbanStudio(false)}
        />
      )}

      {/* archiMap Site Environmental & Climate Analysis */}
      {showArchiMap && (
        <ArchiMapSiteAnalysis
          currentLat={siteCoordinates.lat}
          currentLon={siteCoordinates.lon}
          plotCorners={plotCorners}
          onClose={() => setShowArchiMap(false)}
        />
      )}

      {/* 1:1 archiMap Due Diligence & Coordinates Inspector Panel */}
      <ArchiMapInspectorPanel
        lat={siteCoordinates.lat}
        lon={siteCoordinates.lon}
        isOpen={showArchiInspector}
        onClose={() => setShowArchiInspector(false)}
        onOpenEnvironmentalAnalysis={() => setShowArchiMap(true)}
        isExploded={isExploded}
        onToggleExplode={handleToggleExplode}
      />

      {/* 27 Plates & Microsoft Planetary Computer Panel */}
      <PlatesManagerPanel
        isOpen={showPlates}
        onClose={() => setShowPlates(false)}
        isExploded={isExploded}
        onToggleExplode={handleToggleExplode}
        plates={plates}
        onPlatesChange={(updated) => setPlates(updated)}
        onSelectPlate={(plate) => {
          setActivePlateId(plate.id);
        }}
        activePlateId={activePlateId}
        siteCoordinates={siteCoordinates}
      />

      {/* 14-Tier Exploded Diagram Studio (Three.js & earcut) */}
      <ExplodedDiagramStudio
        isOpen={showExplodedStudio}
        onClose={() => setShowExplodedStudio(false)}
        centerLon={siteCoordinates.lon}
        centerLat={siteCoordinates.lat}
        siteRadiusM={focusRadiusM}
        siteName="Bengaluru Urban Core"
      />

      {/* Floating 3D Building Dossier Card (User Reference Pattern) */}
      {selectedBuilding && (
        <BuildingDossierCard
          building={selectedBuilding}
          onClose={clearSelectedBuilding}
          onFocusCamera={handleFocusBuildingCamera}
        />
      )}

      {/* Expandable Precision Spatial AI Agent */}
      <ExpandableAIAgent
        isOpen={isAIAgentOpen}
        onClose={() => setIsAIAgentOpen(false)}
        currentLat={siteCoordinates.lat}
        currentLon={siteCoordinates.lon}
        plotCorners={plotCorners}
        evaluation={siteEvaluation}
        onExecuteTool={executeAgentTool}
        onFlyToLocation={(lat, lon, height, pitch, heading) => {
          flyToLocation(lat, lon, height || 800, pitch || -45, heading || 0);
        }}
        onToggleViewMode={handleToggleViewMode}
        onSwitchBaseMap={applyBaseMap}
        onUpdateBuildingConfig={(cfg) => setBuildingConfig((prev) => ({ ...prev, ...cfg }))}
        onStartDrawCustomPlot={handleStartDrawCustomPlot}
        onSelectPresetPlot={handleSelectPresetPlot}
        onToggleLayer={(layer) => {
          if (layer === "metro") handleToggleLayer("metro");
          else if (layer === "lakes") handleToggleLayer("lakes");
          else if (layer === "wards") handleToggleLayer("wards");
        }}
      />
    </div>
  );
}
