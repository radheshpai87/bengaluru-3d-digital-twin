"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

import {
  LayerState,
  BaseMapStyle,
  DigitalTwinStyle,
  InspectorData
} from "@/types/map";
import NavigationControls from "@/components/NavigationControls";
import StatusBar from "@/components/StatusBar";
import DigitalTwinInspector from "@/components/DigitalTwinInspector";
import ArchiMapStudioOverlay, { ActivePlotData, ActiveBuildingConfig } from "@/components/ArchiMapStudioOverlay";
import ArchiMapInspectorPanel from "@/components/ArchiMapInspectorPanel";
import ArchiMapSiteAnalysis from "@/components/ArchiMapSiteAnalysis";
import UrbanExportStudio from "@/components/UrbanExportStudio";
import PlatesManagerPanel from "@/components/PlatesManagerPanel";
import ExpandableAIAgent from "@/components/ExpandableAIAgent";
import { PlateItem } from "@/types/plates";
import { DEFAULT_27_PLATES, generateStrataPlatesGeoJSON } from "@/utils/planetary-computer";
import { PenTool, RotateCcw, Sparkles } from "lucide-react";
import {
  createRectangularCorners,
  calculatePolygonAreaAndLengths,
  evaluateSite
} from "@/utils/land-due-diligence";
import { SiteEvaluationResult } from "@/types/due-diligence";
import { AgentToolCall, ToolResult, toolSchemas, validateToolCall } from "@/lib/naksha-tools";
import { computeBuildingFootprint, measureConceptualBuilding } from "@/utils/conceptual-building";
import { projectFingerprint } from "@/lib/land-assessment";

// Helper to compute perimeter handle point at circle edge
const getPerimeterPoint = (centerLon: number, centerLat: number, radiusM: number): [number, number] => {
  const cosLat = Math.cos((centerLat * Math.PI) / 180);
  const lonOffset = radiusM / (111320 * cosLat);
  return [centerLon + lonOffset, centerLat];
};

interface OpenFreeMapViewerProps {
  onSwitchToCesiumBackup?: () => void;
}

export default function OpenFreeMapViewer({ onSwitchToCesiumBackup }: OpenFreeMapViewerProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const centerMarkerRef = useRef<maplibregl.Marker | null>(null);
  const resizeMarkerRef = useRef<maplibregl.Marker | null>(null);

  // Core Map State
  const [loading, setLoading] = useState<boolean>(true);
  const loadingMessage = "Connecting to OpenFreeMap 3D (tiles.openfreemap.org)...";
  const [baseMap, setBaseMap] = useState<BaseMapStyle>("osm"); // 'osm' = OpenFreeMap 3D, 'google-hybrid' = Satellite Map
  const [viewMode, setViewMode] = useState<"2D" | "3D">("3D");
  const [twinStyle, setTwinStyle] = useState<DigitalTwinStyle>("geolibre-typology");
  const [isExploded, setIsExploded] = useState<boolean>(false);
  const isExplodedRef = useRef<boolean>(false);

  // Telemetry
  const [cameraState, setCameraState] = useState({
    lat: 12.9791,
    lon: 77.5856,
    height: 1450,
    heading: 55,
    pitch: 60
  });

  // Site coordinates (Palace Road / Central College, Bengaluru)
  const [siteCoordinates, setSiteCoordinates] = useState({
    lat: 12.9791,
    lon: 77.5856,
    elevation: 920
  });
  const siteCoordinatesRef = useRef(siteCoordinates);
  useEffect(() => {
    siteCoordinatesRef.current = siteCoordinates;
  }, [siteCoordinates]);

  // Parcel & Focus Selection
  const [hasSelectedArea, setHasSelectedArea] = useState<boolean>(true);
  const [focusRadiusM, setFocusRadiusM] = useState<number>(1000);
  const focusRadiusMRef = useRef<number>(1000);
  useEffect(() => {
    focusRadiusMRef.current = focusRadiusM;
  }, [focusRadiusM]);

  const [isPickingSite, setIsPickingSite] = useState<boolean>(false);
  const [isAIAgentOpen, setIsAIAgentOpen] = useState<boolean>(false);
  const isPickingSiteRef = useRef<boolean>(false);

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
  const buildingConfigRef = useRef(buildingConfig);
  const agentUndoRef = useRef<{ plot: ActivePlotData | null; config: ActiveBuildingConfig }[]>([]);
  useEffect(() => { buildingConfigRef.current = buildingConfig; }, [buildingConfig]);

  const [siteEvaluation, setSiteEvaluation] = useState<SiteEvaluationResult | null>(null);

  // Inspector & Modals
  const [inspectorData, setInspectorData] = useState<InspectorData | null>(null);
  const [showUrbanStudio, setShowUrbanStudio] = useState<boolean>(false);
  const [showArchiMap, setShowArchiMap] = useState<boolean>(false);
  const [showArchiInspector, setShowArchiInspector] = useState<boolean>(false);
  const [proposedBuildingState, setProposedBuildingState] = useState<{
    name: string;
    storeys: number;
    height: number;
    coordinates: [number, number][];
  } | null>(null);
  void setProposedBuildingState;

  // 27 Plates & Microsoft Planetary Computer State
  const [showPlates, setShowPlates] = useState<boolean>(true);
  const [plates, setPlates] = useState<PlateItem[]>(DEFAULT_27_PLATES);
  const [activePlateId, setActivePlateId] = useState<string | null>(null);

  // 4-Corner Plot Polygon Drawing State
  const [isDrawingPlot, setIsDrawingPlot] = useState<boolean>(false);
  const isDrawingPlotRef = useRef<boolean>(false);
  const [plotCorners, setPlotCorners] = useState<[number, number][]>([]);
  const plotCornersRef = useRef<[number, number][]>([]);

  // Layers
  const [layers, setLayers] = useState<LayerState>({
    buildings: true,
    landmarks: false,
    metro: false,
    flyovers: false,
    roads: true,
    parks: true,
    trees: false, // Turned OFF - no artificial green dots
    lakes: true,
    drains: false,
    wards: false,
    terrain: true
  });
  const layersRef = useRef(layers);
  useEffect(() => {
    layersRef.current = layers;
  }, [layers]);

  // Helper to generate circular GeoJSON polygon
  const createCircleGeoJSON = useCallback((centerLon: number, centerLat: number, radiusM: number) => {
    const points = 64;
    const coords: [number, number][] = [];
    const distanceX = radiusM / (111320 * Math.cos((centerLat * Math.PI) / 180));
    const distanceY = radiusM / 110540;

    for (let i = 0; i < points; i++) {
      const theta = (i / points) * (2 * Math.PI);
      const x = distanceX * Math.cos(theta);
      const y = distanceY * Math.sin(theta);
      coords.push([centerLon + x, centerLat + y]);
    }
    coords.push(coords[0]); // close loop
    return {
      type: "FeatureCollection" as const,
      features: [
        {
          type: "Feature" as const,
          properties: {},
          geometry: {
            type: "Polygon" as const,
            coordinates: [coords]
          }
        }
      ]
    };
  }, []);

  // Sync center and radius markers to coordinates and radius
  const syncMarkersToCoordinates = useCallback((lon: number, lat: number, radiusM: number) => {
    if (centerMarkerRef.current) {
      centerMarkerRef.current.setLngLat([lon, lat]);
    }
    if (resizeMarkerRef.current) {
      const [hLon, hLat] = getPerimeterPoint(lon, lat, radiusM);
      resizeMarkerRef.current.setLngLat([hLon, hLat]);
      const labelEl = document.getElementById("circle-radius-label");
      if (labelEl) {
        labelEl.textContent = radiusM >= 1000 ? `${(radiusM / 1000).toFixed(2)} km` : `${radiusM} m`;
      }
    }
  }, []);

  // Apply Building Typology Colors ("that color thing")
  const applyBuildingColorTheme = useCallback((map: maplibregl.Map, theme: DigitalTwinStyle) => {
    if (!map.getLayer("building-3d")) return;

    if (theme === "geolibre-typology") {
      // GeoLibre Land-use Typology Coloring:
      // High-rise / Commercial: Amber Gold (#f59e0b)
      // Mid-rise Institutional: Lavender (#a855f7)
      // Residential: Sky Blue (#38bdf8)
      // Civic / Public: Coral Rose (#fb7185)
      map.setPaintProperty("building-3d", "fill-extrusion-color", [
        "case",
        [">", ["coalesce", ["get", "render_height"], ["*", ["get", "levels"], 3.5], 12], 45],
        "#f59e0b",
        [">", ["coalesce", ["get", "render_height"], ["*", ["get", "levels"], 3.5], 12], 28],
        "#c084fc",
        [">", ["coalesce", ["get", "render_height"], ["*", ["get", "levels"], 3.5], 12], 14],
        "#38bdf8",
        "#fb7185"
      ]);
    } else if (theme === "architectural" || theme === "urban-clay") {
      // Matte Architectural Plaster White with subtle slate tint
      map.setPaintProperty("building-3d", "fill-extrusion-color", "#f1f5f9");
    } else if (theme === "height-coded") {
      // Height Gradient: Emerald -> Cyan -> Blue -> Amber
      map.setPaintProperty("building-3d", "fill-extrusion-color", [
        "interpolate",
        ["linear"],
        ["coalesce", ["get", "render_height"], ["*", ["get", "levels"], 3.5], 10],
        0, "#10b981",
        20, "#06b6d4",
        45, "#3b82f6",
        80, "#f97316"
      ]);
    } else if (theme === "cyber-dark") {
      map.setPaintProperty("building-3d", "fill-extrusion-color", "#1e293b");
    }
  }, []);

  // Switch Base Map: OpenFreeMap 3D vs Satellite Map
  const applyBaseMap = useCallback((style: BaseMapStyle) => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;

    if (style === "osm" || style === "google-streets") {
      // OpenFreeMap 3D (Native vector cartography + colorful 3D buildings)
      if (map.getLayer("esri-satellite-layer")) {
        map.setLayoutProperty("esri-satellite-layer", "visibility", "none");
      }
      applyBuildingColorTheme(map, twinStyle);
      setBaseMap("osm");
    } else {
      // Satellite Map (Esri World Imagery raster tiles underneath 3D buildings)
      if (map.getLayer("esri-satellite-layer")) {
        map.setLayoutProperty("esri-satellite-layer", "visibility", "visible");
      }
      // Contrast chalk white buildings over dark satellite imagery
      if (map.getLayer("building-3d")) {
        map.setPaintProperty("building-3d", "fill-extrusion-color", "#ffffff");
      }
      setBaseMap("google-hybrid");
    }
  }, [twinStyle, applyBuildingColorTheme]);

  // Toggle Exploded Axonometric Strata View
  const handleToggleExplode = useCallback((forcedState?: boolean) => {
    const map = mapRef.current;
    if (!map) return;

    const next = forcedState !== undefined ? forcedState : !isExplodedRef.current;
    isExplodedRef.current = next;
    setIsExploded(next);

    const sSrc = map.getSource("precinct-strata-plates") as maplibregl.GeoJSONSource;
    if (sSrc) {
      if (next) {
        const strataData = generateStrataPlatesGeoJSON(
          siteCoordinatesRef.current.lon,
          siteCoordinatesRef.current.lat,
          focusRadiusMRef.current
        );
        sSrc.setData(strataData);
      } else {
        sSrc.setData({ type: "FeatureCollection", features: [] });
      }
    }

    if (map.getLayer("building-3d")) {
      map.setPaintProperty(
        "building-3d",
        "fill-extrusion-base",
        next ? 144 : ["coalesce", ["get", "render_min_height"], 0]
      );
      map.setPaintProperty(
        "building-3d",
        "fill-extrusion-height",
        next
          ? ["+", ["coalesce", ["get", "render_height"], 15], 144]
          : ["coalesce", ["get", "render_height"], ["*", ["get", "levels"], 3.5], 12]
      );
    }

    if (map.getLayer("proposed-building-extrusion")) {
      map.setPaintProperty("proposed-building-extrusion", "fill-extrusion-base", next ? 144 : 0);
      map.setPaintProperty(
        "proposed-building-extrusion",
        "fill-extrusion-height",
        next ? ["+", ["get", "height"], 144] : ["get", "height"]
      );
    }

    // Pitch & angle camera to match Image 0 architectural axonometric exploded strata view
    map.easeTo({
      pitch: next ? 62 : 60,
      bearing: next ? 42 : 0,
      duration: 1400
    });
  }, []);

  // Toggle 2D / 3D Mode
  const handleToggleViewMode = useCallback((mode: "2D" | "3D") => {
    const map = mapRef.current;
    setViewMode(mode);
    if (!map) return;

    if (mode === "2D") {
      map.easeTo({
        pitch: 0,
        bearing: 0,
        duration: 800
      });
      if (map.getLayer("building-3d")) {
        map.setLayoutProperty("building-3d", "visibility", "none");
      }
    } else {
      map.easeTo({
        pitch: 50,
        bearing: 25,
        duration: 1000
      });
      if (map.getLayer("building-3d")) {
        map.setLayoutProperty("building-3d", "visibility", "visible");
      }
    }
  }, []);

  // Fly to location
  const flyToLocation = useCallback((lat: number, lon: number, _height = 1400, pitch = 50, bearing = 25) => {
    void _height;
    const map = mapRef.current;
    if (!map) return;
    map.flyTo({
      center: [lon, lat],
      zoom: 16,
      pitch,
      bearing,
      essential: true,
      duration: 1200
    });
    setSiteCoordinates({ lat, lon, elevation: 920 });
    siteCoordinatesRef.current = { lat, lon, elevation: 920 };
    setHasSelectedArea(true);
    const circleSource = map.getSource("precinct-focus-circle") as maplibregl.GeoJSONSource;
    if (circleSource) {
      circleSource.setData(createCircleGeoJSON(lon, lat, focusRadiusMRef.current));
    }
    syncMarkersToCoordinates(lon, lat, focusRadiusMRef.current);
  }, [createCircleGeoJSON, syncMarkersToCoordinates]);

  // Plot & 3D Building Handlers
  const handleSelectPresetPlot = useCallback((widthFt: number, depthFt: number, name: string) => {
    const corners = createRectangularCorners(
      siteCoordinatesRef.current.lon,
      siteCoordinatesRef.current.lat,
      widthFt,
      depthFt
    );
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
    activePlotRef.current = plot;
    setProposedBuildingState({
      name,
      storeys: buildingConfig.floors,
      height: buildingConfig.floors * 3.5,
      coordinates: corners
    });
  }, [buildingConfig.floors]);

  const handleStartDrawCustomPlot = useCallback(() => {
    setIsDrawingPlot(true);
    isDrawingPlotRef.current = true;
    setPlotCorners([]);
    plotCornersRef.current = [];
  }, []);

  const handleClearPlot = useCallback(() => {
    setActivePlot(null);
    activePlotRef.current = null;
    setSiteEvaluation(null);
    setProposedBuildingState(null);
    setPlotCorners([]);
    const map = mapRef.current;
    if (map && map.isStyleLoaded()) {
      const pSrc = map.getSource("chosen-plot-source") as maplibregl.GeoJSONSource;
      if (pSrc) pSrc.setData({ type: "FeatureCollection", features: [] });
      const bSrc = map.getSource("proposed-building-3d") as maplibregl.GeoJSONSource;
      if (bSrc) bSrc.setData({ type: "FeatureCollection", features: [] });
    }
  }, []);

  // Re-evaluate site and update 3D building layers when activePlot or buildingConfig changes
  useEffect(() => {
    let active = true;
    const map = mapRef.current;
    setSiteEvaluation(null);
    if (!activePlot) {
      if (map && map.isStyleLoaded()) {
        const pSrc = map.getSource("chosen-plot-source") as maplibregl.GeoJSONSource;
        if (pSrc) pSrc.setData({ type: "FeatureCollection", features: [] });
        const bSrc = map.getSource("proposed-building-3d") as maplibregl.GeoJSONSource;
        if (bSrc) bSrc.setData({ type: "FeatureCollection", features: [] });
      }
      return;
    }

    async function runEval() {
      try {
        const res = await evaluateSite(
          activePlot!.corners.reduce((sum, corner) => sum + corner[1], 0) / activePlot!.corners.length,
          activePlot!.corners.reduce((sum, corner) => sum + corner[0], 0) / activePlot!.corners.length,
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

    // Update Map Layers
    if (map && map.isStyleLoaded()) {
      const plotSource = map.getSource("chosen-plot-source") as maplibregl.GeoJSONSource;
      if (plotSource) {
        const plotCoords = [...activePlot.corners, activePlot.corners[0]];
        plotSource.setData({
          type: "FeatureCollection",
          features: [
            {
              type: "Feature",
              properties: { name: activePlot.name, areaSqFt: activePlot.areaSqFt },
              geometry: { type: "Polygon", coordinates: [plotCoords] }
            }
          ]
        });
      }

      const bldgSource = map.getSource("proposed-building-3d") as maplibregl.GeoJSONSource;
      if (bldgSource) {
        const footprint = computeBuildingFootprint(activePlot.corners, 0.82);
        setProposedBuildingState({ name: activePlot.name, storeys: buildingConfig.floors, height: buildingConfig.floors * 3.5, coordinates: footprint });
        bldgSource.setData({
          type: "FeatureCollection",
          features: [
            {
              type: "Feature",
              properties: {
                height: buildingConfig.floors * 3.5,
                type: buildingConfig.buildingType,
                floors: buildingConfig.floors
              },
              geometry: { type: "Polygon", coordinates: [footprint] }
            }
          ]
        });
      }
    }

    return () => {
      active = false;
    };
  }, [activePlot, buildingConfig, siteCoordinates]);

  // Initialize MapLibre GL with OpenFreeMap Style
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (typeof window !== "undefined") {
      maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");
    }

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: "https://tiles.openfreemap.org/styles/liberty",
      center: [77.5856, 12.9791], // Bengaluru Palace Road / Central College
      zoom: 16.0,
      pitch: 60,
      bearing: 55,
      maxPitch: 85
    });
    mapRef.current = map;
    map.dragRotate.enable();
    map.touchZoomRotate.enableRotation();

    map.on("load", () => {
      setLoading(false);

      // OpenFreeMap 3D Lighting (Isometric Sun Light from Northwest)
      map.setLight({
        anchor: "viewport",
        color: "#ffffff",
        intensity: 0.45,
        position: [1.15, 210, 30]
      });

      // 1. Configure OpenFreeMap Native 3D Building Extrusions ("that color thing")
      if (map.getLayer("building-3d")) {
        map.setLayoutProperty("building-3d", "visibility", "visible");
        map.setPaintProperty("building-3d", "fill-extrusion-opacity", 0.95);
        map.setPaintProperty("building-3d", "fill-extrusion-height", [
          "coalesce",
          ["get", "render_height"],
          ["*", ["get", "levels"], 3.5],
          15
        ]);
        map.setPaintProperty("building-3d", "fill-extrusion-base", [
          "coalesce",
          ["get", "render_min_height"],
          0
        ]);
        applyBuildingColorTheme(map, "geolibre-typology");
      } else {
        // Fallback: If style didn't declare building-3d, add it directly from openmaptiles vector source
        map.addLayer({
          id: "building-3d",
          type: "fill-extrusion",
          source: "openmaptiles",
          "source-layer": "building",
          minzoom: 13,
          paint: {
            "fill-extrusion-color": [
              "case",
              [">", ["coalesce", ["get", "render_height"], ["*", ["get", "levels"], 3.5], 12], 45],
              "#f59e0b",
              [">", ["coalesce", ["get", "render_height"], ["*", ["get", "levels"], 3.5], 12], 28],
              "#c084fc",
              [">", ["coalesce", ["get", "render_height"], ["*", ["get", "levels"], 3.5], 12], 14],
              "#38bdf8",
              "#fb7185"
            ],
            "fill-extrusion-height": [
              "coalesce",
              ["get", "render_height"],
              ["*", ["get", "levels"], 3.5],
              12
            ],
            "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
            "fill-extrusion-opacity": 0.95
          }
        });
      }

      // 2. Add Satellite Raster Imagery Source (for the 🛰️ Satellite Map toggle)
      if (!map.getSource("esri-satellite")) {
        map.addSource("esri-satellite", {
          type: "raster",
          tiles: [
            "https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
          ],
          tileSize: 256
        });
        map.addLayer(
          {
            id: "esri-satellite-layer",
            type: "raster",
            source: "esri-satellite",
            layout: { visibility: "none" }
          },
          "building-3d" // Placed underneath 3D buildings
        );
      }

      // 3. Add Site Focus Precinct Circle Boundary
      const initialCircle = createCircleGeoJSON(77.5856, 12.9791, 1000);
      map.addSource("precinct-focus-circle", {
        type: "geojson",
        data: initialCircle
      });
      map.addLayer({
        id: "precinct-circle-line",
        type: "line",
        source: "precinct-focus-circle",
        paint: {
          "line-color": "#10b981",
          "line-width": 2.5,
          "line-dasharray": [3, 2],
          "line-opacity": 0.85
        }
      });
      map.addLayer({
        id: "precinct-circle-fill",
        type: "fill",
        source: "precinct-focus-circle",
        paint: {
          "fill-color": "#10b981",
          "fill-opacity": 0.05
        }
      });

      // 4. Add Chosen Plot Boundary Source & Layers
      map.addSource("chosen-plot-source", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] }
      });
      map.addLayer({
        id: "chosen-plot-fill",
        type: "fill",
        source: "chosen-plot-source",
        paint: {
          "fill-color": "#f59e0b",
          "fill-opacity": 0.18
        }
      });
      map.addLayer({
        id: "chosen-plot-line",
        type: "line",
        source: "chosen-plot-source",
        paint: {
          "line-color": "#f59e0b",
          "line-width": 3.0,
          "line-dasharray": [3, 1.5]
        }
      });

      // 5. Add Proposed 3D Building Extrusion Layer
      map.addSource("proposed-building-3d", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] }
      });
      map.addLayer({
        id: "proposed-building-extrusion",
        type: "fill-extrusion",
        source: "proposed-building-3d",
        paint: {
          "fill-extrusion-color": [
            "case",
            ["==", ["get", "type"], "commercial"], "#f59e0b",
            ["==", ["get", "type"], "residential"], "#38bdf8",
            ["==", ["get", "type"], "mixed"], "#c084fc",
            "#10b981"
          ],
          "fill-extrusion-height": ["get", "height"],
          "fill-extrusion-base": 0,
          "fill-extrusion-opacity": 0.95
        }
      });

      // 6. Add 3D Strata Plates & Axonometric Plumb Posts Layer (Image 0 reference)
      map.addSource("precinct-strata-plates", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] }
      });
      map.addLayer({
        id: "precinct-strata-extrusion",
        type: "fill-extrusion",
        source: "precinct-strata-plates",
        paint: {
          "fill-extrusion-color": ["get", "color"],
          "fill-extrusion-base": ["get", "base"],
          "fill-extrusion-height": ["get", "height"],
          "fill-extrusion-opacity": ["get", "opacity"]
        }
      });

      // A. Interactive Center Draggable Pin (Drag to move circle center)
      const centerEl = document.createElement("div");
      centerEl.className = "flex flex-col items-center cursor-grab active:cursor-grabbing select-none";
      centerEl.innerHTML = `
        <div style="background: rgba(18,18,20,0.92); border: 1.5px solid #10b981; color: #34d399; font-family: ui-monospace, monospace; font-size: 10px; font-weight: 600; padding: 2px 8px; border-radius: 9999px; box-shadow: 0 4px 12px rgba(0,0,0,0.6); display: flex; align-items: center; gap: 5px; pointer-events: none; margin-bottom: 2px; white-space: nowrap;">
          <span style="width: 6px; height: 6px; border-radius: 50%; background: #10b981; display: inline-block;"></span>
          <span>Site Center · Drag to move</span>
        </div>
        <div style="width: 22px; height: 22px; border-radius: 50%; background: rgba(16,185,129,0.3); border: 2.5px solid #10b981; display: flex; align-items: center; justify-content: center; box-shadow: 0 0 10px rgba(16,185,129,0.6);">
          <div style="width: 8px; height: 8px; border-radius: 50%; background: #ffffff;"></div>
        </div>
      `;

      const centerMarker = new maplibregl.Marker({
        element: centerEl,
        draggable: true,
        anchor: "center"
      })
        .setLngLat([siteCoordinates.lon, siteCoordinates.lat])
        .addTo(map);

      centerMarker.on("drag", () => {
        const lngLat = centerMarker.getLngLat();
        const newLon = Number(lngLat.lng.toFixed(5));
        const newLat = Number(lngLat.lat.toFixed(5));
        siteCoordinatesRef.current = { lat: newLat, lon: newLon, elevation: 920 };
        setSiteCoordinates({ lat: newLat, lon: newLon, elevation: 920 });

        const cSrc = map.getSource("precinct-focus-circle") as maplibregl.GeoJSONSource;
        if (cSrc) {
          cSrc.setData(createCircleGeoJSON(newLon, newLat, focusRadiusMRef.current));
        }

        if (isExplodedRef.current) {
          const sSrc = map.getSource("precinct-strata-plates") as maplibregl.GeoJSONSource;
          if (sSrc) sSrc.setData(generateStrataPlatesGeoJSON(newLon, newLat, focusRadiusMRef.current));
        }

        if (resizeMarkerRef.current) {
          const [hLon, hLat] = getPerimeterPoint(newLon, newLat, focusRadiusMRef.current);
          resizeMarkerRef.current.setLngLat([hLon, hLat]);
        }
      });
      centerMarkerRef.current = centerMarker;

      // B. Interactive Perimeter Resize Handle (Drag to make circle bigger / smaller)
      const resizeEl = document.createElement("div");
      resizeEl.className = "flex items-center cursor-ew-resize active:cursor-grabbing select-none group";
      resizeEl.innerHTML = `
        <div style="width: 28px; height: 28px; border-radius: 50%; background: #10b981; border: 2.5px solid #ffffff; display: flex; align-items: center; justify-content: center; color: #09090b; font-weight: 900; font-size: 13px; box-shadow: 0 4px 14px rgba(0,0,0,0.6); transition: transform 0.15s ease;" class="hover:scale-125">
          ↔
        </div>
        <div style="margin-left: 8px; background: rgba(18,18,20,0.94); border: 1px solid rgba(16,185,129,0.6); color: #6ee7b7; font-family: ui-monospace, monospace; font-size: 11px; font-weight: 600; padding: 4px 10px; border-radius: 8px; box-shadow: 0 4px 16px rgba(0,0,0,0.6); pointer-events: none; white-space: nowrap;">
          <span id="circle-radius-label">${focusRadiusM >= 1000 ? `${(focusRadiusM / 1000).toFixed(2)} km` : `${focusRadiusM} m`}</span> · Drag to resize
        </div>
      `;

      const [initHLon, initHLat] = getPerimeterPoint(siteCoordinates.lon, siteCoordinates.lat, focusRadiusM);
      const resizeMarker = new maplibregl.Marker({
        element: resizeEl,
        draggable: true,
        anchor: "center"
      })
        .setLngLat([initHLon, initHLat])
        .addTo(map);

      resizeMarker.on("drag", () => {
        const lngLat = resizeMarker.getLngLat();
        const cLat = siteCoordinatesRef.current.lat;
        const cLon = siteCoordinatesRef.current.lon;
        const cosLat = Math.cos((cLat * Math.PI) / 180);
        const dX = (lngLat.lng - cLon) * (111320 * cosLat);
        const dY = (lngLat.lat - cLat) * 110540;
        const rawDist = Math.hypot(dX, dY);

        // Clamp between 100m and 5000m
        const newRadius = Math.max(100, Math.min(5000, Math.round(rawDist / 10) * 10));
        focusRadiusMRef.current = newRadius;
        setFocusRadiusM(newRadius);

        const labelEl = document.getElementById("circle-radius-label");
        if (labelEl) {
          labelEl.textContent = newRadius >= 1000 ? `${(newRadius / 1000).toFixed(2)} km` : `${newRadius} m`;
        }

        const cSrc = map.getSource("precinct-focus-circle") as maplibregl.GeoJSONSource;
        if (cSrc) {
          cSrc.setData(createCircleGeoJSON(cLon, cLat, newRadius));
        }

        if (isExplodedRef.current) {
          const sSrc = map.getSource("precinct-strata-plates") as maplibregl.GeoJSONSource;
          if (sSrc) sSrc.setData(generateStrataPlatesGeoJSON(cLon, cLat, newRadius));
        }
      });

      resizeMarker.on("dragend", () => {
        const [snapLon, snapLat] = getPerimeterPoint(
          siteCoordinatesRef.current.lon,
          siteCoordinatesRef.current.lat,
          focusRadiusMRef.current
        );
        resizeMarker.setLngLat([snapLon, snapLat]);
      });
      resizeMarkerRef.current = resizeMarker;
    });

    // Camera Telemetry Listener
    map.on("move", () => {
      const center = map.getCenter();
      const zoom = map.getZoom();
      const pitch = map.getPitch();
      const bearing = map.getBearing();

      // Estimate altitude in meters from zoom level
      const estimatedAlt = Math.round(40000000 / Math.pow(2, zoom));

      setCameraState({
        lat: Number(center.lat.toFixed(5)),
        lon: Number(center.lng.toFixed(5)),
        height: estimatedAlt,
        heading: Math.round(bearing < 0 ? bearing + 360 : bearing),
        pitch: Math.round(-pitch)
      });
    });

    // Map Click Handler for 3D Building Inspection & Site Selection
    map.on("click", (e) => {
      const lat = Number(e.lngLat.lat.toFixed(5));
      const lon = Number(e.lngLat.lng.toFixed(5));

      // 4-Corner Plot Boundary Mode
      if (isDrawingPlotRef.current) {
        const current = plotCornersRef.current;
        if (current.length < 4) {
          const next = [...current, [lon, lat] as [number, number]];
          plotCornersRef.current = next;
          setPlotCorners(next);
          if (next.length === 4) {
            setIsDrawingPlot(false);
            isDrawingPlotRef.current = false;
            const avgLon = next.reduce((s, c) => s + c[0], 0) / 4;
            const avgLat = next.reduce((s, c) => s + c[1], 0) / 4;
            setSiteCoordinates({ lat: avgLat, lon: avgLon, elevation: 920 });
            syncMarkersToCoordinates(avgLon, avgLat, focusRadiusMRef.current);
            const poly = calculatePolygonAreaAndLengths(next);
            const customPlot: ActivePlotData = {
              id: `custom-${Date.now()}`,
              name: "Custom Delineated Plot",
              type: "custom",
              corners: next,
              areaSqFt: poly.areaSqFt,
              areaSqM: poly.areaSqM
            };
            setActivePlot(customPlot);
            setProposedBuildingState({
              name: "Custom 3D Structure",
              storeys: buildingConfig.floors,
              height: buildingConfig.floors * 3.5,
              coordinates: next
            });
          }
        }
        return;
      }

      // Site Selection Mode
      setSiteCoordinates({ lat, lon, elevation: 920 });
      setHasSelectedArea(true);
      if (isPickingSiteRef.current) {
        setIsPickingSite(false);
        isPickingSiteRef.current = false;
      }

      // Update precinct circle position and markers
      const circleSource = map.getSource("precinct-focus-circle") as maplibregl.GeoJSONSource;
      if (circleSource) {
        circleSource.setData(createCircleGeoJSON(lon, lat, focusRadiusMRef.current));
      }
      syncMarkersToCoordinates(lon, lat, focusRadiusMRef.current);

      // Query clicked 3D building feature
      const features = map.queryRenderedFeatures(e.point, { layers: ["building-3d"] });
      if (features && features.length > 0) {
        const feat = features[0];
        const p = feat.properties || {};
        const h = p.render_height || p.height || (p.levels ? p.levels * 3.5 : 18);
        const name = p.name || p.name_en || (h > 45 ? "Commercial High-Rise" : "Urban Structure");
        setInspectorData({
          title: name,
          category: h > 45 ? "Commercial Skyscraper" : h > 25 ? "Commercial Complex" : "Residential / Mixed Use",
          height: Math.round(Number(h)),
          floors: p.levels ? Number(p.levels) : Math.max(1, Math.round(Number(h) / 3.5)),
          elevation: 920,
          lat,
          lon,
          details: {
            "Data Source": "OpenFreeMap (openmaptiles / OpenStreetMap)",
            "Tile Format": "Vector Tiles (.pbf)",
            "Typology Zone": h > 45 ? "Commercial Zone" : "Residential Precinct"
          }
        });
      } else {
        setInspectorData({
          title: "Selected Bengaluru Parcel",
          category: "Urban Site Footprint",
          elevation: 920,
          lat,
          lon,
          details: {
            "Data Source": "OpenFreeMap Vector Tiles (OpenStreetMap)",
            "Elevation Datum": "920m (Bengaluru Plateau)"
          }
        });
      }
    });

    return () => {
      if (centerMarkerRef.current) centerMarkerRef.current.remove();
      if (resizeMarkerRef.current) resizeMarkerRef.current.remove();
      map.remove();
    };
  }, [applyBuildingColorTheme, createCircleGeoJSON, syncMarkersToCoordinates]);

  // Tools share the exact state used by the UI. Refs are updated before returning
  // so a dependent operation in the same agent turn sees the applied change.
  const executeAgentTool = async (call: AgentToolCall): Promise<ToolResult> => {
    try {
      const args = validateToolCall(call);
      const map = mapRef.current;
      const plot = activePlotRef.current;
      const config = buildingConfigRef.current;
      switch (call.function.name) {
        case "read_project":
          return { ok: true, data: {
            fingerprint: await projectFingerprint(plot, config),
            site: { ...siteCoordinatesRef.current, elevationSource: "default estimate, not surveyed" },
            plot,
            building: { ...config, heightM: config.floors * 3.5, floorHeightAssumptionM: 3.5 },
            layers: layersRef.current,
            notes: ["Preset rectangles are hypothetical, not cadastral boundaries.", "Road width is a configured assumption unless supplied by the user.", "Run evaluate_plot for fresh preliminary screening. Title and legal buildability are unverified."],
          } };
        case "search_knowledge": {
          const input = toolSchemas.search_knowledge.parse(args);
          const response = await fetch(`/api/ai-knowledge?q=${encodeURIComponent(input.query)}`, { signal: AbortSignal.timeout(7000) });
          const data = await response.json();
          return response.ok ? { ok: true, data } : { ok: false, error: data.error || "Knowledge retrieval failed." };
        }
        case "search_location": {
          const input = toolSchemas.search_location.parse(args);
          const response = await fetch(`/api/ai-location?q=${encodeURIComponent(input.query)}`, { signal: AbortSignal.timeout(10000) });
          const data = await response.json();
          return response.ok ? { ok: true, data } : { ok: false, error: data.error || "Location search failed." };
        }
        case "inspect_map": {
          if (!map || !map.isStyleLoaded()) throw new Error("Map is still loading.");
          const seen = new Set<string>();
          const features = map.queryRenderedFeatures().filter(feature => {
            if (!/building|transportation|water|park|landuse/.test(feature.sourceLayer || "")) return false;
            const key = `${feature.sourceLayer}:${feature.id ?? JSON.stringify(feature.properties)}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          });
          return { ok: true, data: {
            bounds: map.getBounds().toArray(), loadedFeatureCount: features.length,
            features: features.slice(0, 40).map(feature => ({ id: feature.id, category: feature.sourceLayer, properties: feature.properties })),
            note: "Sample of currently rendered map features only. Hidden, unloaded or unmapped features may be absent. No ownership, vacancy or sale availability established.",
          } };
        }
        case "undo_design_change": {
          const previous = agentUndoRef.current.pop();
          if (!previous) throw new Error("No AI design change is available to undo in this session.");
          activePlotRef.current = previous.plot;
          buildingConfigRef.current = previous.config;
          setActivePlot(previous.plot);
          setBuildingConfig(previous.config);
          setSiteEvaluation(null);
          if (!previous.plot) setProposedBuildingState(null);
          return { ok: true, data: { ...previous, fingerprint: await projectFingerprint(previous.plot, previous.config) } };
        }
        case "navigate": {
          const input = toolSchemas.navigate.parse(args);
          if (!map || !map.isStyleLoaded()) throw new Error("Map is still loading. Please retry.");
          if (plot) throw new Error("A plot is already selected. Clear it using the plot controls before changing sites, to avoid evaluating the wrong location.");
          flyToLocation(input.lat, input.lon);
          await new Promise(resolve => setTimeout(resolve, 1400));
          return { ok: true, data: { ...input, note: "Site selected; no parcel boundary or ownership established." } };
        }
        case "set_view": {
          if (!map || !map.isStyleLoaded()) throw new Error("Map is still loading.");
          const input = toolSchemas.set_view.parse(args);
          handleToggleViewMode(input.mode);
          return { ok: true, data: input };
        }
        case "set_basemap": {
          if (!map || !map.isStyleLoaded()) throw new Error("Map is still loading.");
          const input = toolSchemas.set_basemap.parse(args);
          applyBaseMap(input.style);
          return { ok: true, data: input };
        }
        case "set_layer_visibility": {
          const input = toolSchemas.set_layer_visibility.parse(args);
          // Do not advertise toggles for layers not wired in this viewer.
          if (!map || !map.isStyleLoaded()) throw new Error("Map is still loading.");
          const ids = map.getStyle().layers.filter(layer => {
            const sourceLayer = "source-layer" in layer ? layer["source-layer"] : "";
            if (input.layer === "buildings") return layer.id === "building-3d";
            if (input.layer === "roads") return sourceLayer === "transportation" || sourceLayer === "transportation_name";
            if (input.layer === "lakes") return sourceLayer === "water" || sourceLayer === "water_name";
            return /park/i.test(layer.id);
          }).map(layer => layer.id);
          if (!ids.length) throw new Error("This layer is not available in the current map style.");
          for (const id of ids) map.setLayoutProperty(id, "visibility", input.visible ? "visible" : "none");
          layersRef.current = { ...layersRef.current, [input.layer]: input.visible };
          setLayers(layersRef.current);
          return { ok: true, data: input };
        }
        case "create_concept_plot": {
          if (!map || !map.isStyleLoaded()) throw new Error("Map is still loading.");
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
          return { ok: true, data: { ...next, fingerprint: await projectFingerprint(plot, next), heightM: next.floors * 3.5, note: "Conceptual block updated. Evaluate the plot to review preliminary constraints. Footprint is a scaled illustration, not a verified setback envelope." } };
        }
        case "evaluate_plot": {
          if (!plot) throw new Error("No plot selected. Supply a boundary or dimensions for a hypothetical plot.");
          const lat = plot.corners.reduce((sum, corner) => sum + corner[1], 0) / plot.corners.length;
          const lon = plot.corners.reduce((sum, corner) => sum + corner[0], 0) / plot.corners.length;
          const result = await evaluateSite(lat, lon, siteCoordinatesRef.current.elevation, {
            ...config, plotWidthFt: plot.widthFt, plotDepthFt: plot.depthFt, customCorners: plot.corners,
          });
          // Ignore a response for a plot/settings the user changed while it was running.
          if (activePlotRef.current !== plot || buildingConfigRef.current !== config) throw new Error("The plot changed during analysis. Run the evaluation again.");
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
            screeningRestriction: result.isBuildingPermitted === false ? "A possible land-use or environmental restriction was flagged by the heuristic evaluator. Classification and ownership remain unverified; obtain authoritative records." : null,
            ownership: "Unknown; authoritative property records required.",
            note: "Distances depend on bundled GIS coverage. Rule values and surveyed access require verification. The visual footprint does not implement these setbacks.",
          } };
        }
      }
      return { ok: false, error: "Unsupported operation." };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "Operation failed." };
    }
  };

  // Navigation Handlers
  const handleZoomIn = () => mapRef.current?.zoomIn();
  const handleZoomOut = () => mapRef.current?.zoomOut();
  const handleResetNorth = () => mapRef.current?.resetNorth();
  const handleToggleTilt = () => {
    const map = mapRef.current;
    if (!map) return;
    const current = map.getPitch();
    map.easeTo({ pitch: current > 20 ? 0 : 55, duration: 600 });
  };
  const handleFlyToHome = () => flyToLocation(12.9791, 77.5856, 1400, 50, 25);

  return (
    <div className="relative w-full h-full bg-[#121214] overflow-hidden select-none">
      {/* MapLibre WebGL Canvas Container */}
      <div ref={mapContainerRef} className="absolute inset-0 w-full h-full" />

      {/* Loading HUD */}
      {loading && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#121214]/90 backdrop-blur-md">
          <div className="flex flex-col items-center gap-3 text-zinc-300">
            <div className="w-10 h-10 border-2 border-emerald-500/40 border-t-emerald-400 rounded-full animate-spin" />
            <span className="text-sm font-medium tracking-wide">{loadingMessage}</span>
            <span className="text-xs text-zinc-500 font-mono">Fetching .pbf vector tiles from tiles.openfreemap.org</span>
          </div>
        </div>
      )}

      {/* Archimaps Studio Overlay (Top Nav, Left Rail, Right Rail, Open-Meteo Atmosphere) */}
      <ArchiMapStudioOverlay
        currentLat={siteCoordinates.lat}
        currentLon={siteCoordinates.lon}
        focusRadiusM={focusRadiusM}
        onSetFocusRadiusM={(r) => {
          setFocusRadiusM(r);
          focusRadiusMRef.current = r;
          const map = mapRef.current;
          if (map) {
            const circleSource = map.getSource("precinct-focus-circle") as maplibregl.GeoJSONSource;
            if (circleSource) {
              circleSource.setData(createCircleGeoJSON(siteCoordinatesRef.current.lon, siteCoordinatesRef.current.lat, r));
            }
            syncMarkersToCoordinates(siteCoordinatesRef.current.lon, siteCoordinatesRef.current.lat, r);
          }
        }}
        onFlyToLocation={flyToLocation}
        onOpen3DModeling={() => setShowUrbanStudio(true)}
        onOpenArchiInspector={() => setShowArchiInspector(true)}
        onOpenSolarClimate={() => setShowArchiMap(true)}
        onCloseStudio={() => {}}
        onToggleLayer={(k) => setLayers((prev) => ({ ...prev, [k]: !prev[k] }))}
        layers={layers}
        viewMode={viewMode}
        onToggleViewMode={handleToggleViewMode}
        onSwitchBaseMap={applyBaseMap}
        baseMap={baseMap}
        hasSelectedArea={hasSelectedArea}
        onClearArea={() => {
          setHasSelectedArea(false);
          setInspectorData(null);
        }}
        isPickingLocation={isPickingSite}
        onTogglePickLocation={() => {
          setIsPickingSite((prev) => {
            const next = !prev;
            isPickingSiteRef.current = next;
            return next;
          });
        }}
        onSwitchTwinStyle={(style) => {
          setTwinStyle(style);
          if (mapRef.current) applyBuildingColorTheme(mapRef.current, style);
        }}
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
        isAIAgentOpen={isAIAgentOpen}
        onToggleAIAgent={() => setIsAIAgentOpen((prev) => !prev)}
      />

      {/* Expandable Precision Spatial AI Agent (Sliding Half-Screen Drawer) */}
      <ExpandableAIAgent
        isOpen={isAIAgentOpen}
        onClose={() => setIsAIAgentOpen(false)}
        currentLat={siteCoordinates.lat}
        currentLon={siteCoordinates.lon}
        plotCorners={plotCorners}
        evaluation={siteEvaluation}
        onExecuteTool={executeAgentTool}
        onFlyToLocation={flyToLocation}
        onToggleViewMode={handleToggleViewMode}
        onSwitchBaseMap={applyBaseMap}
        onUpdateBuildingConfig={(cfg) => setBuildingConfig((prev) => ({ ...prev, ...cfg }))}
        onStartDrawCustomPlot={handleStartDrawCustomPlot}
        onSelectPresetPlot={handleSelectPresetPlot}
        onToggleLayer={(layer) => {
          if (layer === "metro") setLayers((prev) => ({ ...prev, metro: !prev.metro }));
          else if (layer === "lakes") setLayers((prev) => ({ ...prev, lakes: !prev.lakes }));
          else if (layer === "wards") setLayers((prev) => ({ ...prev, wards: !prev.wards }));
        }}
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

      {/* 4-Corner Plot Polygon Guide HUD */}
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
              Click the {["1st (Front-Left)", "2nd (Front-Right)", "3rd (Rear-Right)", "4th (Rear-Left)"][plotCorners.length]} corner on the OpenFreeMap 3D map
            </p>
          </div>
          <div className="flex items-center gap-2 pl-3 border-l border-zinc-700">
            {plotCorners.length > 0 && (
              <button
                onClick={() => setPlotCorners((prev) => prev.slice(0, -1))}
                className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium border border-zinc-600 flex items-center gap-1 transition"
              >
                <RotateCcw className="w-3 h-3" />
                Undo
              </button>
            )}
            <button
              onClick={() => {
                setIsDrawingPlot(false);
                isDrawingPlotRef.current = false;
                setPlotCorners([]);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white text-xs font-medium border border-zinc-700 transition"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Floating Action Pill on Right Edge (Copilot Quick Toggle) */}
      <div className="absolute right-4 top-20 z-30 flex flex-col items-center gap-2 bg-[#121214]/90 backdrop-blur-md p-1.5 rounded-xl border border-zinc-700/60 shadow-xl">
        <button
          onClick={() => setIsAIAgentOpen((prev) => !prev)}
          className={`p-2.5 rounded-lg transition-all ${
            isAIAgentOpen
              ? "bg-emerald-500 text-white shadow-lg shadow-emerald-500/30 scale-105"
              : "text-zinc-300 hover:text-white hover:bg-zinc-800"
          }`}
          title="Toggle Naksha AI Copilot (Chat & Map Pilot)"
        >
          <Sparkles className="w-5 h-5 text-emerald-400" />
        </button>
      </div>

      {/* Navigation Controls */}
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

      {/* Clean Bottom Attribution & Telemetry Bar (Zero Overlap) */}
      <div className="absolute bottom-2 left-4 right-4 z-20 pointer-events-none flex items-center justify-between gap-4 overflow-hidden">
        {/* Attribution Pill */}
        <div className="pointer-events-auto hidden sm:flex items-center gap-2 bg-[#121214]/95 backdrop-blur-md px-3 py-1 rounded-md border border-[#27272a] text-[10px] text-zinc-300 font-mono shadow-md shrink-0 select-none">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0 animate-pulse" />
          <span className="truncate max-w-[320px] lg:max-w-none">
            OpenFreeMap © OpenMapTiles · MapLibre GL · © OpenStreetMap
          </span>
          {onSwitchToCesiumBackup && (
            <button
              onClick={onSwitchToCesiumBackup}
              className="ml-2 px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white border border-zinc-700 text-[9px] transition"
              title="Switch to Cesium 3D Globe backup"
            >
              Cesium Backup
            </button>
          )}
        </div>

        {/* Telemetry Bar */}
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

      {/* Click-to-inspect 3D building drawer */}
      {inspectorData && (
        <DigitalTwinInspector
          data={inspectorData}
          onClose={() => setInspectorData(null)}
          onFocus={(lat, lon) => {
            flyToLocation(lat, lon);
          }}
          onAdoptAsPlot={() => {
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
      )}

      {/* 3D Modeling Studio Modal */}
      {showUrbanStudio && (
        <UrbanExportStudio
          initialLat={siteCoordinates.lat || cameraState.lat}
          initialLon={siteCoordinates.lon || cameraState.lon}
          focusRadiusM={focusRadiusM || 500}
          proposedBuilding={proposedBuildingState}
          onClose={() => setShowUrbanStudio(false)}
        />
      )}

      {/* ArchiMap Solar & Climate Analysis Modal */}
      {showArchiMap && (
        <ArchiMapSiteAnalysis
          onClose={() => setShowArchiMap(false)}
          currentLat={siteCoordinates.lat}
          currentLon={siteCoordinates.lon}
        />
      )}

      {/* ArchiMap 15-Min & Climate Inspector Panel */}
      {showArchiInspector && (
        <ArchiMapInspectorPanel
          isOpen={showArchiInspector}
          onClose={() => setShowArchiInspector(false)}
          lat={siteCoordinates.lat}
          lon={siteCoordinates.lon}
          onToggleExplode={handleToggleExplode}
          isExploded={isExploded}
        />
      )}
    </div>
  );
}
