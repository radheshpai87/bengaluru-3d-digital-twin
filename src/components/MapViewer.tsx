"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  LayerState,
  BaseMapStyle,
  Mesh3DSource,
  DigitalTwinStyle,
  ImportedLayer,
  InspectorData
} from "@/types/map";
import { BuildingConfig, SiteEvaluationResult } from "@/types/due-diligence";
import { BENGALURU_3D_LANDMARKS } from "@/data/bengaluru-3d-landmarks";
import { BENGALURU_METRO_LINES } from "@/data/bengaluru-metro-3d";
import { BENGALURU_FLYOVERS_3D } from "@/data/bengaluru-flyovers-3d";
import Sidebar from "@/components/Sidebar";
import SearchBar from "@/components/SearchBar";
import NavigationControls from "@/components/NavigationControls";
import StatusBar from "@/components/StatusBar";
import TokenModal from "@/components/TokenModal";
import DigitalTwinInspector from "@/components/DigitalTwinInspector";
import { PenTool, RotateCcw } from "lucide-react";
import { calculatePolygonAreaAndLengths } from "@/utils/land-due-diligence";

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

  if (window.Cesium) return Promise.resolve(window.Cesium);

  return new Promise((resolve, reject) => {
    const existing = document.querySelector('script[src="/cesium/Cesium.js"]');
    if (existing) {
      if (window.Cesium) {
        resolve(window.Cesium);
      } else {
        existing.addEventListener("load", () => resolve(window.Cesium));
        existing.addEventListener("error", reject);
      }
      return;
    }

    const script = document.createElement("script");
    script.src = "/cesium/Cesium.js";
    script.async = true;
    script.onload = () => {
      resolve(window.Cesium);
    };
    script.onerror = (err) => {
      reject(new Error("Failed to load /cesium/Cesium.js: " + err));
    };
    document.body.appendChild(script);
  });
}

// 1. Architectural Clean Shader - High-end Digital Twin aesthetic with floor level delineations
function createArchitecturalShader(Cesium: any) {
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
        
        // Floor plate groove lines every 3.5 meters
        float heightMeters = length(fsInput.attributes.positionWC);
        float floorMod = fract(heightMeters / 3.5);
        float floorLine = smoothstep(0.0, 0.08, floorMod) * smoothstep(1.0, 0.92, floorMod);
        
        vec3 roofColor = vec3(0.80, 0.82, 0.86);
        vec3 facadeColor = mix(vec3(0.92, 0.93, 0.96), vec3(0.68, 0.72, 0.78), 1.0 - floorLine);
        
        material.diffuse = mix(facadeColor, roofColor, isRoof);
        material.roughness = mix(0.38, 0.85, isRoof);
        material.specular = vec3(mix(0.45, 0.08, isRoof));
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
function createCyberDarkShader(Cesium: any) {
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

export default function MapViewer() {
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
  const pinDataSourceRef = useRef<any>(null);
  const baseImageryLayerRef = useRef<any>(null);
  const google3DTilesetRef = useRef<any>(null);
  const proposedBuildingDSRef = useRef<any>(null);

  // Component state
  const [loading, setLoading] = useState(true);
  const [loadingMessage, setLoadingMessage] = useState("Initializing Cesium 3D Digital Twin...");
  const [hasIonToken, setHasIonToken] = useState(false);
  const [tokenModalOpen, setTokenModalOpen] = useState(false);
  const [importedLayers, setImportedLayers] = useState<ImportedLayer[]>([]);
  const [meshSource, setMeshSource] = useState<Mesh3DSource>("osm");
  const [twinStyle, setTwinStyle] = useState<DigitalTwinStyle>("architectural");
  const [inspectorData, setInspectorData] = useState<InspectorData | null>(null);

  // Land Due Diligence & Building Planner State
  const [siteCoordinates, setSiteCoordinates] = useState({
    lat: 12.9716,
    lon: 77.5946,
    elevation: 920
  });
  const [isPickingSite, setIsPickingSite] = useState<boolean>(false);
  const isPickingSiteRef = useRef<boolean>(false);

  // 4-Corner Plot Polygon Drawing State
  const plotDrawingDSRef = useRef<any>(null);
  const [isDrawingPlot, setIsDrawingPlot] = useState<boolean>(false);
  const isDrawingPlotRef = useRef<boolean>(false);
  const [plotCorners, setPlotCorners] = useState<[number, number][]>([]);
  const plotCornersRef = useRef<[number, number][]>([]);
  const renderPlotVisualsRef = useRef<(corners: [number, number][]) => void>(() => {});

  // Camera & view telemetry
  const [cameraState, setCameraState] = useState({
    lat: 12.9716,
    lon: 77.5946,
    height: 2500,
    heading: 15,
    pitch: -35
  });

  // Layer toggles state
  const [layers, setLayers] = useState<LayerState>({
    buildings: true,
    metro: true,
    flyovers: true,
    roads: true,
    parks: true,
    lakes: true,
    drains: true,
    wards: true,
    terrain: true
  });

  const layersRef = useRef<LayerState>(layers);
  useEffect(() => {
    layersRef.current = layers;
  }, [layers]);

  const [baseMap, setBaseMap] = useState<BaseMapStyle>("google-streets");

  // Read stored or env Cesium Ion token
  const getCesiumToken = useCallback(() => {
    if (typeof window === "undefined") return CESIUM_EVAL_TOKEN;
    const local = localStorage.getItem("bengaluru_cesium_ion_token");
    if (local && local.trim()) return local.trim();
    const envToken = process.env.NEXT_PUBLIC_CESIUM_ION_TOKEN;
    if (envToken && envToken.trim()) return envToken.trim();
    return CESIUM_EVAL_TOKEN;
  }, []);

  // Update base map imagery
  const applyBaseMap = useCallback(async (style: BaseMapStyle) => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!viewer || !Cesium) return;

    try {
      viewer.imageryLayers.removeAll();

      if (style === "google-streets") {
        const provider = new Cesium.UrlTemplateImageryProvider({
          url: "https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}",
          subdomains: ["0", "1", "2", "3"],
          maximumLevel: 20,
          credit: "© Google Maps"
        });
        baseImageryLayerRef.current = viewer.imageryLayers.add(new Cesium.ImageryLayer(provider));
      } else if (style === "google-hybrid") {
        const provider = new Cesium.UrlTemplateImageryProvider({
          url: "https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}",
          subdomains: ["0", "1", "2", "3"],
          maximumLevel: 20,
          credit: "© Google Maps, Maxar"
        });
        baseImageryLayerRef.current = viewer.imageryLayers.add(new Cesium.ImageryLayer(provider));
      } else if (style === "aerial") {
        const provider = new Cesium.UrlTemplateImageryProvider({
          url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
          maximumLevel: 19,
          credit: "© Esri, Maxar, Earthstar Geographics"
        });
        baseImageryLayerRef.current = viewer.imageryLayers.add(new Cesium.ImageryLayer(provider));
      } else if (style === "dark") {
        const provider = new Cesium.UrlTemplateImageryProvider({
          url: "https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png",
          maximumLevel: 19,
          credit: "© CartoDB, © OpenStreetMap"
        });
        baseImageryLayerRef.current = viewer.imageryLayers.add(new Cesium.ImageryLayer(provider));
      } else {
        const provider = new Cesium.UrlTemplateImageryProvider({
          url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
          maximumLevel: 19,
          credit: "© OpenStreetMap contributors"
        });
        baseImageryLayerRef.current = viewer.imageryLayers.add(new Cesium.ImageryLayer(provider));
      }
      setBaseMap(style);
    } catch (err) {
      console.warn("Failed to switch base map imagery:", err);
    }
  }, []);

  // Switch Digital Twin visual shader styles
  const handleSwitchTwinStyle = useCallback((style: DigitalTwinStyle) => {
    const osmBuildings = osmBuildingsRef.current;
    const Cesium = cesiumRef.current;
    if (!osmBuildings || !Cesium) return;

    if (style === "architectural") {
      osmBuildings.customShader = createArchitecturalShader(Cesium);
    } else if (style === "height-coded") {
      osmBuildings.customShader = createHeightCodedShader(Cesium);
    } else if (style === "cyber-dark") {
      osmBuildings.customShader = createCyberDarkShader(Cesium);
    }
    setTwinStyle(style);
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

      // Base imagery provider: Google Maps Complete Street & Road Network
      const initialBaseProvider = new Cesium.UrlTemplateImageryProvider({
        url: "https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}",
        subdomains: ["0", "1", "2", "3"],
        maximumLevel: 20,
        credit: "© Google Maps"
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
      baseImageryLayerRef.current = viewer.imageryLayers.get(0);

      viewer.scene.globe.enableLighting = false;
      viewer.scene.highDynamicRange = true;
      viewer.scene.globe.depthTestAgainstTerrain = true;
      viewer.scene.globe.maximumScreenSpaceError = 2.0;
      viewer.scene.globe.preloadSiblings = false;
      viewer.scene.fog.density = 0.0002;
      viewer.resolutionScale = Math.min(window.devicePixelRatio || 1.0, 1.5);

      // 2. Add Cesium OSM 3D Buildings - Clean Architectural Digital Twin Shader
      setLoadingMessage("Synthesizing 3D buildings with architectural digital twin shaders...");
      try {
        const osmBuildings = await Cesium.createOsmBuildingsAsync();
        osmBuildings.customShader = createArchitecturalShader(Cesium);
        viewer.scene.primitives.add(osmBuildings);
        osmBuildingsRef.current = osmBuildings;
      } catch (err) {
        console.warn("Cesium OSM Buildings load failed:", err);
      }

      // 3. Add 3D Elevated Namma Metro Viaducts, Pillars & Stations
      setLoadingMessage("Constructing 3D elevated Namma Metro viaducts & stations...");
      const metroDS = new Cesium.CustomDataSource("bengaluru-3d-metro");
      BENGALURU_METRO_LINES.forEach((line) => {
        const coords = line.coordinates;
        const positions = Cesium.Cartesian3.fromDegreesArray(
          coords.flatMap(([lon, lat]) => [lon, lat])
        );

        // 3D Elevated Viaduct Corridor Box Girder
        metroDS.entities.add({
          name: line.name,
          properties: {
            category: "Namma Metro",
            deckHeight: line.deckHeight,
            description: `${line.name} elevated transit corridor running across Bengaluru.`
          },
          corridor: {
            positions,
            width: line.deckWidth,
            cornerType: Cesium.CornerType.ROUNDED,
            height: line.deckHeight,
            extrudedHeight: line.deckHeight - 1.8,
            material: Cesium.Color.fromCssColorString(line.color),
            heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
            extrudedHeightReference: Cesium.HeightReference.RELATIVE_TO_GROUND
          }
        });

        // Median road-level transit track footprint (matching Google Maps alignment)
        metroDS.entities.add({
          name: `${line.name} Surface Alignment`,
          polyline: {
            positions: Cesium.Cartesian3.fromDegreesArray(
              coords.flatMap(([lon, lat]) => [lon, lat])
            ),
            width: 3.5,
            material: Cesium.Color.fromCssColorString(line.color),
            clampToGround: true,
            classificationType: Cesium.ClassificationType.TERRAIN
          }
        });

        // Elevated support piers along line
        generateSupportPillars(
          Cesium,
          metroDS,
          coords,
          line.deckHeight,
          80,
          1.2,
          "#52525b"
        );

        // 3D Elevated Stations
        line.stations.forEach((stn) => {
          metroDS.entities.add({
            name: `${stn.name} Metro Station`,
            position: Cesium.Cartesian3.fromDegrees(stn.lon, stn.lat, stn.height),
            properties: {
              category: "Metro Station",
              height: stn.height,
              stationCode: stn.code,
              metroLine: line.name,
              description: `Elevated station along ${line.name}. Station Code: ${stn.code}`
            },
            box: {
              dimensions: new Cesium.Cartesian3(24, 65, 8.5),
              material: Cesium.Color.fromCssColorString(line.color).withAlpha(0.95),
              outline: true,
              outlineColor: Cesium.Color.WHITE,
              heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND
            },
            point: {
              pixelSize: 8,
              color: Cesium.Color.fromCssColorString(line.color),
              outlineColor: Cesium.Color.WHITE,
              outlineWidth: 2,
              heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND
            },
            label: {
              text: `🚇 ${stn.name}`,
              font: "bold 11px -apple-system, BlinkMacSystemFont, sans-serif",
              style: Cesium.LabelStyle.FILL_AND_OUTLINE,
              fillColor: Cesium.Color.WHITE,
              outlineColor: Cesium.Color.BLACK,
              outlineWidth: 2,
              verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
              pixelOffset: new Cesium.Cartesian2(0, -18),
              heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
              distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 7500)
            }
          });
        });
      });
      await viewer.dataSources.add(metroDS);
      metroDataSourceRef.current = metroDS;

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
            outline: true,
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

        // Midpoint landmark label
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

      // Pin data source for search selections
      const pinDS = new Cesium.CustomDataSource("search-pins");
      await viewer.dataSources.add(pinDS);
      pinDataSourceRef.current = pinDS;

      // 10. Interactive Digital Twin Click-to-Inspect Handler
      const clickHandler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
      clickHandler.setInputAction((movement: any) => {
        const cartesian = viewer.scene.pickPosition(movement.position);
        let lat = 12.9716;
        let lon = 77.5946;
        let elevation = 920;
        if (cartesian) {
          const carto = Cesium.Cartographic.fromCartesian(cartesian);
          lat = Cesium.Math.toDegrees(carto.latitude);
          lon = Cesium.Math.toDegrees(carto.longitude);
          elevation = Math.round(carto.height) || 920;
        }

        // Intercept click if user is drawing 4-point plot boundary
        if (isDrawingPlotRef.current) {
          const current = plotCornersRef.current;
          if (current.length < 4) {
            const nextCorners = [...current, [lon, lat] as [number, number]];
            plotCornersRef.current = nextCorners;
            setPlotCorners(nextCorners);
            renderPlotVisualsRef.current(nextCorners);

            if (nextCorners.length === 4) {
              setIsDrawingPlot(false);
              isDrawingPlotRef.current = false;
              const sumLon = nextCorners.reduce((s, c) => s + c[0], 0);
              const sumLat = nextCorners.reduce((s, c) => s + c[1], 0);
              setSiteCoordinates({
                lat: sumLat / 4,
                lon: sumLon / 4,
                elevation
              });
            }
          }
          return;
        }

        // Intercept click if user is in "Pick Site on 3D Map" mode
        if (isPickingSiteRef.current) {
          setSiteCoordinates({
            lat,
            lon,
            elevation
          });
          setIsPickingSite(false);
          isPickingSiteRef.current = false;
          return;
        }

        const picked = viewer.scene.pick(movement.position);
        if (!picked) {
          setInspectorData(null);
          return;
        }

        if (picked.id) {
          const entity = picked.id;
          const props = entity.properties ? entity.properties.getValue(Cesium.JulianDate.now()) : {};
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

          setInspectorData({
            title: typeof rawName === "string" ? rawName : "Commercial / Residential Building",
            category: Number(height) > 60 ? "Skyscraper" : Number(height) > 25 ? "Commercial Structure" : "Urban Building",
            height: Math.round(Number(height)),
            floors: Number(levels),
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

      // Fly to initial camera target: Central Bengaluru (Vidhana Soudha / CBD)
      viewer.camera.flyTo({
        destination: Cesium.Cartesian3.fromDegrees(77.5907, 12.9720, 1600),
        orientation: {
          heading: Cesium.Math.toRadians(35.0),
          pitch: Cesium.Math.toRadians(-28.0),
          roll: 0.0
        },
        duration: 2.0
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
                      width: 2.8,
                      material: color.brighten(0.35, new Cesium.Color()),
                      clampToGround: true,
                      classificationType: Cesium.ClassificationType.TERRAIN,
                      distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 95000)
                    }
                  });

                  // Centroid badge label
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
      if (osmBuildingsRef.current) osmBuildingsRef.current.show = nextState;
      if (landmarksDataSourceRef.current) landmarksDataSourceRef.current.show = nextState;
    } else if (layerKey === "metro") {
      if (metroDataSourceRef.current) metroDataSourceRef.current.show = nextState;
      if (overtureMetroDataSourceRef.current) overtureMetroDataSourceRef.current.show = nextState;
    } else if (layerKey === "flyovers") {
      if (flyoversDataSourceRef.current) flyoversDataSourceRef.current.show = nextState;
    } else if (layerKey === "parks") {
      if (parksDataSourceRef.current) parksDataSourceRef.current.show = nextState;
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
  }, [layers]);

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
    } else if (layerKey === "metro") {
      flyToLocation(12.9780, 77.6385, 750, -28, 260); // Indiranagar Metro Viaduct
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
  const haversineDistanceM = (lon1: number, lat1: number, lon2: number, lat2: number): number => {
    const R = 6371000;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round(R * c * 10) / 10;
  };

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

    // 1. Pins and labels for each corner
    corners.forEach((pt, idx) => {
      const letter = cornerLetters[idx] || `${idx + 1}`;
      ds.entities.add({
        name: `Corner ${letter}`,
        position: Cesium.Cartesian3.fromDegrees(pt[0], pt[1]),
        point: {
          pixelSize: 13,
          color: Cesium.Color.fromCssColorString("#10b981"),
          outlineColor: Cesium.Color.WHITE,
          outlineWidth: 2.5,
          heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
        },
        label: {
          text: `Corner ${letter}`,
          font: "bold 11px -apple-system, BlinkMacSystemFont, sans-serif",
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          fillColor: Cesium.Color.WHITE,
          outlineColor: Cesium.Color.BLACK,
          outlineWidth: 2.5,
          showBackground: true,
          backgroundColor: Cesium.Color.fromCssColorString("#064e3b").withAlpha(0.9),
          backgroundPadding: new Cesium.Cartesian2(6, 4),
          pixelOffset: new Cesium.Cartesian2(0, -18),
          verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
          heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
        }
      });
    });

    // 2. Connecting Lines & Midpoint Badges
    if (corners.length >= 2) {
      for (let i = 0; i < corners.length - 1; i++) {
        const p1 = corners[i];
        const p2 = corners[i + 1];
        ds.entities.add({
          name: `Edge ${cornerLetters[i]}–${cornerLetters[i + 1]}`,
          polyline: {
            positions: Cesium.Cartesian3.fromDegreesArray([p1[0], p1[1], p2[0], p2[1]]),
            width: 3.5,
            material: new Cesium.PolylineGlowMaterialProperty({
              glowPower: 0.2,
              color: Cesium.Color.fromCssColorString("#10b981")
            }),
            clampToGround: true
          }
        });

        const midLon = (p1[0] + p2[0]) / 2;
        const midLat = (p1[1] + p2[1]) / 2;
        const dM = haversineDistanceM(p1[0], p1[1], p2[0], p2[1]);
        const dFt = dM * 3.28084;

        ds.entities.add({
          name: `Edge Dimension ${cornerLetters[i]}–${cornerLetters[i + 1]}`,
          position: Cesium.Cartesian3.fromDegrees(midLon, midLat),
          label: {
            text: `${dFt.toFixed(1)} ft (${dM.toFixed(1)}m)`,
            font: "bold 10px monospace",
            fillColor: Cesium.Color.fromCssColorString("#a7f3d0"),
            showBackground: true,
            backgroundColor: Cesium.Color.fromCssColorString("#064e3b").withAlpha(0.85),
            backgroundPadding: new Cesium.Cartesian2(4, 3),
            heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
          }
        });
      }
    }

    // 3. Close the loop if all 4 corners clicked
    if (corners.length === 4) {
      const pLast = corners[3];
      const pFirst = corners[0];

      ds.entities.add({
        name: `Edge D–A`,
        polyline: {
          positions: Cesium.Cartesian3.fromDegreesArray([pLast[0], pLast[1], pFirst[0], pFirst[1]]),
          width: 3.5,
          material: new Cesium.PolylineGlowMaterialProperty({
            glowPower: 0.2,
            color: Cesium.Color.fromCssColorString("#10b981")
          }),
          clampToGround: true
        }
      });

      const midLon = (pLast[0] + pFirst[0]) / 2;
      const midLat = (pLast[1] + pFirst[1]) / 2;
      const dM = haversineDistanceM(pLast[0], pLast[1], pFirst[0], pFirst[1]);
      const dFt = dM * 3.28084;

      ds.entities.add({
        name: `Edge Dimension D–A`,
        position: Cesium.Cartesian3.fromDegrees(midLon, midLat),
        label: {
          text: `${dFt.toFixed(1)} ft (${dM.toFixed(1)}m)`,
          font: "bold 10px monospace",
          fillColor: Cesium.Color.fromCssColorString("#a7f3d0"),
          showBackground: true,
          backgroundColor: Cesium.Color.fromCssColorString("#064e3b").withAlpha(0.85),
          backgroundPadding: new Cesium.Cartesian2(4, 3),
          heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
        }
      });

      // Ground Parcel Polygon
      const flatCoords = corners.flatMap((c) => [c[0], c[1]]);
      ds.entities.add({
        name: "Plot Parcel Area",
        polygon: {
          hierarchy: Cesium.Cartesian3.fromDegreesArray(flatCoords),
          material: Cesium.Color.fromCssColorString("#10b981").withAlpha(0.22),
          classificationType: Cesium.ClassificationType.TERRAIN
        }
      });

      // Centroid Area Badge
      const poly = calculatePolygonAreaAndLengths(corners);
      const cLon = corners.reduce((s, c) => s + c[0], 0) / 4;
      const cLat = corners.reduce((s, c) => s + c[1], 0) / 4;
      ds.entities.add({
        name: "Parcel Area Badge",
        position: Cesium.Cartesian3.fromDegrees(cLon, cLat),
        label: {
          text: `📐 Land Parcel Area\n${poly.areaSqFt.toLocaleString()} sq.ft (${poly.areaSqM} m²)`,
          font: "bold 11px -apple-system, BlinkMacSystemFont, sans-serif",
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          fillColor: Cesium.Color.WHITE,
          outlineColor: Cesium.Color.fromCssColorString("#064e3b"),
          outlineWidth: 2,
          showBackground: true,
          backgroundColor: Cesium.Color.fromCssColorString("#064e3b").withAlpha(0.92),
          backgroundPadding: new Cesium.Cartesian2(8, 6),
          heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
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

      // 1. Plot boundary ground parcel
      ds.entities.add({
        name: `Land Parcel (${result.plotAreaSqFt.toLocaleString()} sq.ft)`,
        polygon: {
          hierarchy: Cesium.Cartesian3.fromDegreesArray(flatCoords),
          material: Cesium.Color.fromCssColorString("#10b981").withAlpha(0.22),
          classificationType: Cesium.ClassificationType.TERRAIN
        }
      });

      // 2. Extruded 3D Proposed Building Polygon
      ds.entities.add({
        name: `Proposed Building (${config.floors} Floors)`,
        polygon: {
          hierarchy: Cesium.Cartesian3.fromDegreesArray(flatCoords),
          extrudedHeight: bldgHeightM,
          material: Cesium.Color.fromCssColorString("#f59e0b").withAlpha(0.68),
          outline: true,
          outlineColor: Cesium.Color.WHITE,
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
            material: Cesium.Color.WHITE.withAlpha(0.85),
            heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND
          }
        });
      }

      // 4. Centroid Telemetry Badge
      ds.entities.add({
        name: "Building Telemetry Badge",
        position: Cesium.Cartesian3.fromDegrees(centroidLon, centroidLat, bldgHeightM + 4.0),
        label: {
          text: `🏡 Proposed Building (${config.buildingType.toUpperCase()})\nCustom 4-Point Parcel: ${result.plotAreaSqFt.toLocaleString()} sq.ft (${result.plotAreaSqM} m²)\n${config.floors} Storeys (${bldgHeightM.toFixed(1)}m) • FAR: ${result.permissibleFar.toFixed(2)} • BUA: ${result.maxBuiltUpAreaSqFt.toLocaleString()} sq.ft`,
          font: "bold 11px -apple-system, BlinkMacSystemFont, sans-serif",
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          fillColor: Cesium.Color.WHITE,
          outlineColor: Cesium.Color.fromCssColorString("#18181b"),
          outlineWidth: 3,
          showBackground: true,
          backgroundColor: Cesium.Color.fromCssColorString("#18181b").withAlpha(0.92),
          backgroundPadding: new Cesium.Cartesian2(8, 6),
          verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
          heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND
        }
      });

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
    } else {
      const plotWidthM = (config.plotWidthFt || 30) * 0.3048;
      const plotDepthM = (config.plotDepthFt || 40) * 0.3048;
      const bldgWidthM = Math.max(3.0, plotWidthM - (result.setbacks.leftM + result.setbacks.rightM));
      const bldgDepthM = Math.max(3.0, plotDepthM - (result.setbacks.frontM + result.setbacks.rearM));

      const halfW = (plotWidthM / 2) / 108000;
      const halfD = (plotDepthM / 2) / 111000;
      ds.entities.add({
        name: `Plot Boundary`,
        rectangle: {
          coordinates: new Cesium.Rectangle(
            Cesium.Math.toRadians(lon - halfW),
            Cesium.Math.toRadians(lat - halfD),
            Cesium.Math.toRadians(lon + halfW),
            Cesium.Math.toRadians(lat + halfD)
          ),
          material: Cesium.Color.fromCssColorString("#10b981").withAlpha(0.22),
          classificationType: Cesium.ClassificationType.TERRAIN
        }
      });

      ds.entities.add({
        name: `Proposed Building (${config.floors} Floors)`,
        position: Cesium.Cartesian3.fromDegrees(lon, lat, bldgHeightM / 2),
        box: {
          dimensions: new Cesium.Cartesian3(bldgWidthM, bldgDepthM, bldgHeightM),
          material: Cesium.Color.fromCssColorString("#f59e0b").withAlpha(0.72),
          outline: true,
          outlineColor: Cesium.Color.WHITE,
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
            material: Cesium.Color.WHITE.withAlpha(0.85),
            heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND
          }
        });
      }

      ds.entities.add({
        name: "Building Telemetry Badge",
        position: Cesium.Cartesian3.fromDegrees(lon, lat, bldgHeightM + 3.5),
        label: {
          text: `🏡 Proposed House (${result.plotAreaSqFt.toLocaleString()} sq.ft)\n${config.floors} Storeys (${bldgHeightM.toFixed(1)}m) • FAR: ${result.permissibleFar.toFixed(2)}\nBUA: ${result.maxBuiltUpAreaSqFt.toLocaleString()} sq.ft`,
          font: "bold 11px -apple-system, BlinkMacSystemFont, sans-serif",
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          fillColor: Cesium.Color.WHITE,
          outlineColor: Cesium.Color.fromCssColorString("#18181b"),
          outlineWidth: 3,
          showBackground: true,
          backgroundColor: Cesium.Color.fromCssColorString("#18181b").withAlpha(0.9),
          backgroundPadding: new Cesium.Cartesian2(8, 6),
          verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
          heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND
        }
      });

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
    }
  }, []);

  const handleClear3DBuilding = useCallback(() => {
    if (proposedBuildingDSRef.current) {
      proposedBuildingDSRef.current.entities.removeAll();
    }
  }, []);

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

      {/* Floating Top Bar (Search + Title) */}
      <div className="absolute top-4 left-4 sm:left-88 z-30 flex items-center gap-3">
        <SearchBar onSelectLocation={flyToLocation} />
      </div>

      {/* Digital Twin Asset Inspector Card */}
      <DigitalTwinInspector
        data={inspectorData}
        onClose={() => setInspectorData(null)}
        onFocus={flyToLocation}
      />

      {/* Sidebar with GIS layer toggles and digital twin controls */}
      <Sidebar
        layers={layers}
        onToggleLayer={handleToggleLayer}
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
      />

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

      {/* Bottom Status Telemetry Bar */}
      <div className="absolute right-4 bottom-2 z-30 hidden md:block">
        <StatusBar
          lat={cameraState.lat}
          lon={cameraState.lon}
          height={cameraState.height}
          heading={cameraState.heading}
          pitch={cameraState.pitch}
          terrainActive={layers.terrain}
        />
      </div>

      {/* Cesium Ion Token Modal */}
      <TokenModal
        isOpen={tokenModalOpen}
        onClose={() => setTokenModalOpen(false)}
        currentToken={getCesiumToken()}
        onSaveToken={handleSaveToken}
      />
    </div>
  );
}
