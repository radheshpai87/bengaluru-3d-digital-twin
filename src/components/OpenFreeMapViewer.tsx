"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

import {
  LayerState,
  BaseMapStyle,
  DigitalTwinStyle,
  InspectorData,
  SelectedBuildingData
} from "@/types/map";
import {
  ActivePlotData,
  ActiveBuildingConfig
} from "@/components/ArchiMapStudioOverlay";
import { SiteEvaluationResult } from "@/types/due-diligence";
import {
  createRectangularCorners,
  calculatePolygonAreaAndLengths,
  evaluateSite
} from "@/utils/land-due-diligence";
import { validatePolygonPlot } from "@/utils/PlotPlacementValidator";
import { BENGALURU_METRO_LINES } from "@/data/bengaluru-metro-3d";
import NavigationControls from "@/components/NavigationControls";
import StatusBar from "@/components/StatusBar";
import DigitalTwinInspector from "@/components/DigitalTwinInspector";
import ArchiMapStudioOverlay from "@/components/ArchiMapStudioOverlay";
import ArchiMapInspectorPanel from "@/components/ArchiMapInspectorPanel";
import ArchiMapSiteAnalysis from "@/components/ArchiMapSiteAnalysis";
import UrbanExportStudio from "@/components/UrbanExportStudio";
import ExplodedDiagramStudio from "@/components/ExplodedDiagramStudio";
import { generateBengaluruUrbanTrees } from "@/utils/urban-3d-generator";
import { PenTool, RotateCcw, AlertTriangle, X } from "lucide-react";

export interface OpenFreeMapViewerProps {
  initialLat?: number;
  initialLon?: number;
  initialRadiusM?: number;
  onSwitchToCesium?: (coords: { lat: number; lon: number }, radiusM: number) => void;
}

export default function OpenFreeMapViewer({
  initialLat = 12.8450,
  initialLon = 77.6675,
  initialRadiusM = 1000,
  onSwitchToCesium
}: OpenFreeMapViewerProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);

  // Core Map State
  const [loading, setLoading] = useState<boolean>(true);
  const loadingMessage = "Connecting to OpenFreeMap 3D (tiles.openfreemap.org)...";
  const [baseMap, setBaseMap] = useState<BaseMapStyle>("osm"); // 'osm' = OpenFreeMap 3D, 'google-hybrid' = Satellite Map
  const [viewMode, setViewMode] = useState<"2D" | "3D">("3D");
  const [twinStyle, setTwinStyle] = useState<DigitalTwinStyle>("geolibre-typology");
  const [showExplodedStudio, setShowExplodedStudio] = useState<boolean>(false);
  const [isExploded, setIsExploded] = useState<boolean>(false);
  const isExplodedRef = useRef<boolean>(false);

  // Telemetry
  const [cameraState, setCameraState] = useState({
    lat: initialLat,
    lon: initialLon,
    height: 1450,
    heading: 25,
    pitch: 50
  });

  // Site coordinates (Bengaluru)
  const [siteCoordinates, setSiteCoordinates] = useState({
    lat: initialLat,
    lon: initialLon,
    elevation: 920
  });
  const siteCoordinatesRef = useRef(siteCoordinates);
  useEffect(() => {
    siteCoordinatesRef.current = siteCoordinates;
  }, [siteCoordinates]);

  // Parcel & Focus Selection
  const [hasSelectedArea, setHasSelectedArea] = useState<boolean>(true);
  const [focusRadiusM, setFocusRadiusM] = useState<number>(initialRadiusM);
  const focusRadiusMRef = useRef<number>(initialRadiusM);
  useEffect(() => {
    focusRadiusMRef.current = focusRadiusM;
  }, [focusRadiusM]);

  const [isPickingSite, setIsPickingSite] = useState<boolean>(false);
  const isPickingSiteRef = useRef<boolean>(false);

  // Plot & Building States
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

  const [siteEvaluation, setSiteEvaluation] = useState<SiteEvaluationResult | null>(null);
  const [selectedBuilding, setSelectedBuilding] = useState<SelectedBuildingData | null>(null);
  const [plotPlacementAlert, setPlotPlacementAlert] = useState<{
    type: string;
    entityName?: string;
    message: string;
    dataSource?: string;
    statutoryRule?: string;
    recommendation?: string;
  } | null>(null);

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
  void proposedBuildingState;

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
    trees: false,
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

  // Update trees GeoJSON layer
  const updateTreeSource = useCallback((map: maplibregl.Map, lat: number, lon: number, radiusM: number) => {
    const treeData = generateBengaluruUrbanTrees(lat, lon, radiusM);
    const geojson: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: treeData.map((t, idx) => ({
        type: "Feature",
        id: idx,
        properties: {
          height: t.height || 10,
          radius: t.canopyRadius || 4,
          elevation: t.elevation || 920
        },
        geometry: {
          type: "Point",
          coordinates: [t.lon, t.lat]
        }
      }))
    };

    const source = map.getSource("openfreemap-trees") as maplibregl.GeoJSONSource;
    if (source) {
      source.setData(geojson);
    }
  }, []);

  // Update in-progress plot drawing layer
  const updatePlotDrawingSource = useCallback((map: maplibregl.Map, corners: [number, number][]) => {
    const source = map.getSource("plot-drawing-source") as maplibregl.GeoJSONSource;
    if (!source) return;

    const features: GeoJSON.Feature[] = [];

    // 1. Point markers for clicked corners
    corners.forEach((c, idx) => {
      features.push({
        type: "Feature",
        id: `point-${idx}`,
        properties: { index: idx + 1 },
        geometry: { type: "Point", coordinates: c }
      });
    });

    // 2. LineString connecting corners
    if (corners.length >= 2) {
      features.push({
        type: "Feature",
        properties: {},
        geometry: { type: "LineString", coordinates: corners }
      });
    }

    // 3. Polygon preview if 3 or 4 points
    if (corners.length >= 3) {
      features.push({
        type: "Feature",
        properties: {},
        geometry: { type: "Polygon", coordinates: [[...corners, corners[0]]] }
      });
    }

    source.setData({
      type: "FeatureCollection",
      features
    });
  }, []);

  // Update confirmed active plot polygon & proposed 3D building extrusion
  const updateActivePlotAndBuilding = useCallback((
    map: maplibregl.Map,
    plot: ActivePlotData | null,
    config: ActiveBuildingConfig
  ) => {
    const plotSource = map.getSource("active-plot-source") as maplibregl.GeoJSONSource;
    const bldgSource = map.getSource("proposed-building-source") as maplibregl.GeoJSONSource;

    if (!plot) {
      if (plotSource) plotSource.setData({ type: "FeatureCollection", features: [] });
      if (bldgSource) bldgSource.setData({ type: "FeatureCollection", features: [] });
      return;
    }

    // Set Active Plot Polygon
    if (plotSource) {
      plotSource.setData({
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            properties: { name: plot.name, areaSqFt: plot.areaSqFt },
            geometry: {
              type: "Polygon",
              coordinates: [[...plot.corners, plot.corners[0]]]
            }
          }
        ]
      });
    }

    // Compute setback building footprint (inset 20% towards centroid)
    if (bldgSource && plot.corners.length >= 3) {
      const avgLon = plot.corners.reduce((s, c) => s + c[0], 0) / plot.corners.length;
      const avgLat = plot.corners.reduce((s, c) => s + c[1], 0) / plot.corners.length;
      const insetCorners = plot.corners.map(([lon, lat]) => [
        avgLon + (lon - avgLon) * 0.78,
        avgLat + (lat - avgLat) * 0.78
      ]);

      bldgSource.setData({
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            properties: {
              name: "Proposed 3D Building",
              height: config.floors * 3.5,
              floors: config.floors
            },
            geometry: {
              type: "Polygon",
              coordinates: [[...insetCorners, insetCorners[0]]]
            }
          }
        ]
      });
    }
  }, []);

  // Preset Plot Placement Handler
  const handleSelectPresetPlot = useCallback((widthFt: number, depthFt: number, name: string) => {
    const corners = createRectangularCorners(
      siteCoordinatesRef.current.lon,
      siteCoordinatesRef.current.lat,
      widthFt,
      depthFt
    );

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
      storeys: buildingConfigRef.current.floors,
      height: buildingConfigRef.current.floors * 3.5,
      coordinates: corners
    });
    const map = mapRef.current;
    if (map) {
      updateActivePlotAndBuilding(map, plot, buildingConfigRef.current);
    }
    evaluateSite(siteCoordinatesRef.current.lat, siteCoordinatesRef.current.lon, 920, {
      plotWidthFt: widthFt,
      plotDepthFt: depthFt,
      customCorners: corners,
      roadWidthM: buildingConfigRef.current.roadWidthM,
      floors: buildingConfigRef.current.floors,
      buildingType: buildingConfigRef.current.buildingType
    }).then(setSiteEvaluation);
  }, [updateActivePlotAndBuilding]);

  // Start Drawing Custom 4-Corner Plot
  const handleStartDrawCustomPlot = useCallback(() => {
    setIsDrawingPlot(true);
    isDrawingPlotRef.current = true;
    setPlotCorners([]);
    plotCornersRef.current = [];
    setPlotPlacementAlert(null);
    const map = mapRef.current;
    if (map) {
      updatePlotDrawingSource(map, []);
      updateActivePlotAndBuilding(map, null, buildingConfigRef.current);
    }
  }, [updatePlotDrawingSource, updateActivePlotAndBuilding]);

  // Clear Plot Selection
  const handleClearPlot = useCallback(() => {
    setActivePlot(null);
    setSiteEvaluation(null);
    setProposedBuildingState(null);
    setPlotCorners([]);
    plotCornersRef.current = [];
    setPlotPlacementAlert(null);
    const map = mapRef.current;
    if (map) {
      updateActivePlotAndBuilding(map, null, buildingConfigRef.current);
      updatePlotDrawingSource(map, []);
    }
  }, [updateActivePlotAndBuilding, updatePlotDrawingSource]);

  // Adopt Existing Building as Plot
  const handleAdoptBuildingAsPlot = useCallback((building: SelectedBuildingData) => {
    const sideFt = Math.round(Math.sqrt(building.footprintSqFt));
    const widthFt = Math.max(30, Math.round(sideFt * 0.8));
    const depthFt = Math.max(40, Math.round(building.footprintSqFt / widthFt));

    const corners = createRectangularCorners(building.lon, building.lat, widthFt, depthFt);
    const plot: ActivePlotData = {
      id: `adopted-${Date.now()}`,
      name: `Site: ${building.name}`,
      type: "footprint",
      corners,
      widthFt,
      depthFt,
      areaSqFt: building.footprintSqFt,
      areaSqM: building.footprintSqM
    };
    setActivePlot(plot);
    setProposedBuildingState({
      name: building.name,
      storeys: building.floors,
      height: building.heightM,
      coordinates: corners
    });
    const map = mapRef.current;
    if (map) {
      updateActivePlotAndBuilding(map, plot, buildingConfigRef.current);
    }
    evaluateSite(building.lat, building.lon, 920, {
      plotWidthFt: widthFt,
      plotDepthFt: depthFt,
      customCorners: corners,
      roadWidthM: buildingConfigRef.current.roadWidthM,
      floors: building.floors,
      buildingType: building.typology.toLowerCase().includes("commercial") ? "commercial" : "residential"
    }).then(setSiteEvaluation);
  }, [updateActivePlotAndBuilding]);

  // Update Building Config (Floors, Type, Road Width)
  const handleUpdateBuildingConfig = useCallback((cfg: Partial<ActiveBuildingConfig>) => {
    setBuildingConfig((prev) => {
      const next = { ...prev, ...cfg };
      buildingConfigRef.current = next;
      const plot = activePlotRef.current;
      const map = mapRef.current;
      if (plot && map) {
        updateActivePlotAndBuilding(map, plot, next);
        evaluateSite(siteCoordinatesRef.current.lat, siteCoordinatesRef.current.lon, 920, {
          plotWidthFt: plot.widthFt,
          plotDepthFt: plot.depthFt,
          customCorners: plot.corners,
          roadWidthM: next.roadWidthM,
          floors: next.floors,
          buildingType: next.buildingType
        }).then(setSiteEvaluation);
      }
      return next;
    });
  }, [updateActivePlotAndBuilding]);

  // Isolate 3D buildings strictly inside the chosen focus circle boundary
  const updatePrecinctIsolatedBuildings = useCallback(async (
    map: maplibregl.Map,
    lat: number,
    lon: number,
    radiusM: number,
    isFocus: boolean
  ) => {
    const isolatedSource = map.getSource("precinct-isolated-buildings-source") as maplibregl.GeoJSONSource;
    if (!isolatedSource) return;

    if (!isFocus) {
      isolatedSource.setData({ type: "FeatureCollection", features: [] });
      if (map.getLayer("building-3d")) {
        map.setLayoutProperty("building-3d", "visibility", layersRef.current.buildings && viewMode === "3D" ? "visible" : "none");
      }
      return;
    }

    const cosLat = Math.cos((lat * Math.PI) / 180);
    const dLat = (radiusM * 1.15) / 111320;
    const dLon = (radiusM * 1.15) / (111320 * cosLat);
    const south = lat - dLat;
    const north = lat + dLat;
    const west = lon - dLon;
    const east = lon + dLon;

    const features: GeoJSON.Feature[] = [];

    try {
      const res = await fetch(`/api/osm/buildings?south=${south.toFixed(5)}&west=${west.toFixed(5)}&north=${north.toFixed(5)}&east=${east.toFixed(5)}`);
      const data = await res.json();

      if (data.success && Array.isArray(data.buildings) && data.buildings.length > 0) {
        for (const b of data.buildings) {
          if (!b.coordinates || b.coordinates.length < 3) continue;
          let sumX = 0;
          let sumY = 0;
          for (const pt of b.coordinates) {
            sumX += pt[0];
            sumY += pt[1];
          }
          const cLon = sumX / b.coordinates.length;
          const cLat = sumY / b.coordinates.length;

          const distM = Math.hypot((cLat - lat) * 111320, (cLon - lon) * (111320 * cosLat));
          if (distM <= radiusM) {
            features.push({
              type: "Feature",
              id: b.id,
              properties: {
                id: b.id,
                name: b.name || "Building Mass",
                height: b.height || 14,
                levels: Math.max(1, Math.round((b.height || 14) / 3.5)),
                type: b.type || "residential"
              },
              geometry: {
                type: "Polygon",
                coordinates: [[...b.coordinates, b.coordinates[0]]]
              }
            });
          }
        }
      }
    } catch (err) {
      console.warn("Could not fetch buildings for circle isolation:", err);
    }

    // Fallback: If no server features returned, query loaded vector tile data directly
    if (features.length === 0) {
      try {
        const sourceFeatures = map.querySourceFeatures("openmaptiles", { sourceLayer: "building" });
        const seenIds = new Set<string | number>();
        for (const feat of sourceFeatures) {
          const fid = feat.id || (feat.properties && feat.properties.id);
          if (fid && seenIds.has(fid)) continue;
          if (fid) seenIds.add(fid);

          if (feat.geometry && (feat.geometry.type === "Polygon" || feat.geometry.type === "MultiPolygon")) {
            const coords = feat.geometry.type === "Polygon" ? feat.geometry.coordinates[0] : feat.geometry.coordinates[0][0];
            if (coords && coords.length > 0) {
              const pt = coords[0];
              const distM = Math.hypot((pt[1] - lat) * 111320, (pt[0] - lon) * (111320 * cosLat));
              if (distM <= radiusM) {
                const p = feat.properties || {};
                const h = p.render_height || (p.levels ? p.levels * 3.5 : 14);
                features.push({
                  type: "Feature",
                  id: fid || `tile-bldg-${features.length}`,
                  properties: {
                    id: fid || `tile-bldg-${features.length}`,
                    name: p.name || "Building Mass",
                    height: h,
                    levels: p.levels || Math.max(1, Math.round(h / 3.5)),
                    type: p.class || "residential"
                  },
                  geometry: feat.geometry
                });
              }
            }
          }
        }
      } catch (err) {
        console.warn("Could not query vector tiles for circle isolation:", err);
      }
    }

    // Hide global citywide buildings so only buildings inside the circle exist
    if (map.getLayer("building-3d")) {
      map.setLayoutProperty("building-3d", "visibility", "none");
    }

    isolatedSource.setData({
      type: "FeatureCollection",
      features
    });
  }, [viewMode]);

  // Apply Building Typology Colors ("that color thing")
  const applyBuildingColorTheme = useCallback((map: maplibregl.Map, theme: DigitalTwinStyle) => {
    if (!map.getLayer("building-3d")) return;

    if (theme === "geolibre-typology") {
      map.setPaintProperty("building-3d", "fill-extrusion-color", [
        "case",
        [">", ["coalesce", ["get", "render_height"], ["*", ["get", "levels"], 3.5], 14], 45],
        "#f59e0b",
        [">", ["coalesce", ["get", "render_height"], ["*", ["get", "levels"], 3.5], 14], 28],
        "#c084fc",
        [">", ["coalesce", ["get", "render_height"], ["*", ["get", "levels"], 3.5], 14], 16],
        "#38bdf8",
        "#64748b"
      ]);
    } else if (theme === "architectural" || theme === "urban-clay") {
      map.setPaintProperty("building-3d", "fill-extrusion-color", "#f1f5f9");
    } else if (theme === "height-coded") {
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

    if (map.getLayer("precinct-isolated-buildings-3d")) {
      if (theme === "geolibre-typology") {
        map.setPaintProperty("precinct-isolated-buildings-3d", "fill-extrusion-color", [
          "case",
          [">", ["coalesce", ["get", "height"], 14], 45],
          "#f59e0b",
          [">", ["coalesce", ["get", "height"], 14], 28],
          "#c084fc",
          [">", ["coalesce", ["get", "height"], 14], 16],
          "#38bdf8",
          "#64748b"
        ]);
      } else if (theme === "architectural" || theme === "urban-clay") {
        map.setPaintProperty("precinct-isolated-buildings-3d", "fill-extrusion-color", "#f1f5f9");
      } else if (theme === "height-coded") {
        map.setPaintProperty("precinct-isolated-buildings-3d", "fill-extrusion-color", [
          "interpolate",
          ["linear"],
          ["coalesce", ["get", "height"], 10],
          0, "#10b981",
          20, "#06b6d4",
          45, "#3b82f6",
          80, "#f97316"
        ]);
      } else if (theme === "cyber-dark") {
        map.setPaintProperty("precinct-isolated-buildings-3d", "fill-extrusion-color", "#1e293b");
      }
    }
  }, []);

  // Switch Base Map: OpenFreeMap 3D vs Satellite Map
  const applyBaseMap = useCallback((style: BaseMapStyle) => {
    if (style === "google-hybrid" || style === "aerial") {
      // User requested Satellite view -> Hand off to Cesium
      if (onSwitchToCesium) {
        onSwitchToCesium(siteCoordinatesRef.current, focusRadiusMRef.current);
        return;
      }
    }
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;

    if (style === "osm" || style === "google-streets") {
      if (map.getLayer("esri-satellite-layer")) {
        map.setLayoutProperty("esri-satellite-layer", "visibility", "none");
      }
      applyBuildingColorTheme(map, twinStyle);
      setBaseMap("osm");
    }
  }, [twinStyle, applyBuildingColorTheme, onSwitchToCesium]);

  // Toggle Exploded Axonometric Strata View (launches Three.js Exploded Diagram Studio)
  const handleToggleExplode = useCallback((forcedState?: boolean) => {
    const next = forcedState !== undefined ? forcedState : !isExplodedRef.current;
    isExplodedRef.current = next;
    setIsExploded(next);
    if (next) {
      setShowExplodedStudio(true);
    }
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
      if (map.getLayer("building")) {
        map.setLayoutProperty("building", "visibility", "visible");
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
      if (map.getLayer("building")) {
        map.setLayoutProperty("building", "visibility", "none");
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
    updateTreeSource(map, lat, lon, focusRadiusMRef.current);
    updatePrecinctIsolatedBuildings(map, lat, lon, focusRadiusMRef.current, true);
  }, [updateTreeSource, createCircleGeoJSON, updatePrecinctIsolatedBuildings]);

  // Initialize MapLibre GL with OpenFreeMap Style
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (typeof window !== "undefined") {
      maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");
    }

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: "https://tiles.openfreemap.org/styles/liberty",
      center: [initialLon, initialLat],
      zoom: 15.6,
      pitch: 50,
      bearing: 25
    });
    mapRef.current = map;

    map.on("load", () => {
      setLoading(false);

      // 1. Configure OpenFreeMap Native 3D Building Extrusions ("that color thing")
      if (map.getLayer("building-3d")) {
        map.setPaintProperty("building-3d", "fill-extrusion-opacity", 0.95);
        // Ensure all buildings extrude worldwide even if OSM lacks explicit render_height
        map.setPaintProperty("building-3d", "fill-extrusion-height", [
          "coalesce",
          ["get", "render_height"],
          ["*", ["get", "levels"], 3.5],
          ["*", ["get", "building:levels"], 3.5],
          14
        ]);
        map.setPaintProperty("building-3d", "fill-extrusion-base", [
          "coalesce",
          ["get", "render_min_height"],
          ["*", ["get", "min_level"], 3.5],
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
              [">", ["coalesce", ["get", "render_height"], ["*", ["get", "levels"], 3.5], 14], 45],
              "#f59e0b",
              [">", ["coalesce", ["get", "render_height"], ["*", ["get", "levels"], 3.5], 14], 28],
              "#c084fc",
              [">", ["coalesce", ["get", "render_height"], ["*", ["get", "levels"], 3.5], 14], 16],
              "#38bdf8",
              "#64748b"
            ],
            "fill-extrusion-height": [
              "coalesce",
              ["get", "render_height"],
              ["*", ["get", "levels"], 3.5],
              ["*", ["get", "building:levels"], 3.5],
              14
            ],
            "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
            "fill-extrusion-opacity": 0.95
          }
        });
      }

      // Hide flat 2D building footprints in 3D mode so flat pink polygons don't bleed underneath
      if (map.getLayer("building")) {
        map.setLayoutProperty("building", "visibility", "none");
      }

      // 2. Add Site Focus Precinct Circle Boundary
      const initialCircle = createCircleGeoJSON(initialLon, initialLat, initialRadiusM);
      map.addSource("precinct-focus-circle", {
        type: "geojson",
        data: initialCircle
      });
      map.addLayer({
        id: "precinct-circle-line",
        type: "line",
        source: "precinct-focus-circle",
        paint: {
          "line-color": "#18181b",
          "line-width": 3.0,
          "line-opacity": 0.9
        }
      });
      map.addLayer({
        id: "precinct-circle-fill",
        type: "fill",
        source: "precinct-focus-circle",
        paint: {
          "fill-color": "#38bdf8",
          "fill-opacity": 0.04
        }
      });

      // 3. Add Procedural 3D Trees Layer
      const initialTrees = generateBengaluruUrbanTrees(initialLat, initialLon, initialRadiusM);
      map.addSource("openfreemap-trees", {
        type: "geojson",
        data: {
          type: "FeatureCollection",
          features: initialTrees.map((t, idx) => ({
            type: "Feature",
            id: idx,
            properties: {
              height: t.height || 10,
              radius: t.canopyRadius || 4
            },
            geometry: {
              type: "Point",
              coordinates: [t.lon, t.lat]
            }
          }))
        }
      });

      map.addLayer({
        id: "tree-shadow",
        type: "circle",
        source: "openfreemap-trees",
        layout: {
          visibility: "none"
        },
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 13, 4, 17, 10],
          "circle-color": "#1e293b",
          "circle-opacity": 0.25,
          "circle-translate": [3, 4]
        }
      });

      map.addLayer({
        id: "tree-canopy",
        type: "circle",
        source: "openfreemap-trees",
        layout: {
          visibility: "none"
        },
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 13, 3.5, 17, 8.5],
          "circle-color": [
            "match",
            ["%", ["id"], 3],
            0, "#4ade80",
            1, "#86efac",
            "#22c55e"
          ],
          "circle-stroke-width": 1.2,
          "circle-stroke-color": "#166534",
          "circle-opacity": 0.92
        }
      });

      // 4. Add Namma Metro Infrastructure Layer
      const metroGeoJSON: GeoJSON.FeatureCollection = {
        type: "FeatureCollection",
        features: [
          ...BENGALURU_METRO_LINES.map((line) => ({
            type: "Feature" as const,
            properties: {
              id: line.id,
              name: line.name,
              color: line.color,
              deckHeight: line.deckHeight
            },
            geometry: {
              type: "LineString" as const,
              coordinates: line.coordinates
            }
          })),
          ...BENGALURU_METRO_LINES.flatMap((line) =>
            line.stations.map((st) => ({
              type: "Feature" as const,
              properties: {
                name: st.name,
                line: st.line,
                code: st.code,
                isInterchange: st.isInterchange
              },
              geometry: {
                type: "Point" as const,
                coordinates: [st.lon, st.lat]
              }
            }))
          )
        ]
      };
      map.addSource("openfreemap-metro", {
        type: "geojson",
        data: metroGeoJSON
      });
      map.addLayer({
        id: "metro-viaduct-layer",
        type: "line",
        source: "openfreemap-metro",
        filter: ["==", ["geometry-type"], "LineString"],
        layout: {
          visibility: layersRef.current.metro ? "visible" : "none",
          "line-join": "round",
          "line-cap": "round"
        },
        paint: {
          "line-color": ["get", "color"],
          "line-width": 4.5,
          "line-opacity": 0.95
        }
      });
      map.addLayer({
        id: "metro-stations-layer",
        type: "circle",
        source: "openfreemap-metro",
        filter: ["==", ["geometry-type"], "Point"],
        layout: {
          visibility: layersRef.current.metro ? "visible" : "none"
        },
        paint: {
          "circle-radius": 4.5,
          "circle-color": "#ffffff",
          "circle-stroke-color": "#18181b",
          "circle-stroke-width": 2
        }
      });

      // 5. In-Progress Plot Drawing Layer
      map.addSource("plot-drawing-source", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] }
      });
      map.addLayer({
        id: "plot-drawing-fill",
        type: "fill",
        source: "plot-drawing-source",
        filter: ["==", ["geometry-type"], "Polygon"],
        paint: {
          "fill-color": "#10b981",
          "fill-opacity": 0.15
        }
      });
      map.addLayer({
        id: "plot-drawing-line",
        type: "line",
        source: "plot-drawing-source",
        filter: ["==", ["geometry-type"], "LineString"],
        paint: {
          "line-color": "#10b981",
          "line-width": 2.5,
          "line-dasharray": [2, 2]
        }
      });
      map.addLayer({
        id: "plot-drawing-points",
        type: "circle",
        source: "plot-drawing-source",
        filter: ["==", ["geometry-type"], "Point"],
        paint: {
          "circle-radius": 6,
          "circle-color": "#10b981",
          "circle-stroke-color": "#ffffff",
          "circle-stroke-width": 2
        }
      });

      // 6. Active Confirmed Plot Boundary
      map.addSource("active-plot-source", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] }
      });
      map.addLayer({
        id: "active-plot-fill",
        type: "fill",
        source: "active-plot-source",
        paint: {
          "fill-color": "#10b981",
          "fill-opacity": 0.22
        }
      });
      map.addLayer({
        id: "active-plot-line",
        type: "line",
        source: "active-plot-source",
        paint: {
          "line-color": "#059669",
          "line-width": 3.0
        }
      });

      // 7. Proposed 3D Extruded Building Layer
      map.addSource("proposed-building-source", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] }
      });
      map.addLayer({
        id: "proposed-building-3d",
        type: "fill-extrusion",
        source: "proposed-building-source",
        paint: {
          "fill-extrusion-color": "#06b6d4",
          "fill-extrusion-height": ["coalesce", ["get", "height"], 14],
          "fill-extrusion-base": 0,
          "fill-extrusion-opacity": 0.92
        }
      });

      // 8. Selected Building Highlight Layer
      map.addSource("selected-building-source", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] }
      });
      map.addLayer({
        id: "selected-building-outline",
        type: "line",
        source: "selected-building-source",
        paint: {
          "line-color": "#f59e0b",
          "line-width": 3.5,
          "line-opacity": 0.95
        }
      });

      // 9. Precinct Isolated 3D Buildings Layer (renders strictly inside focus circle)
      map.addSource("precinct-isolated-buildings-source", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] }
      });
      map.addLayer({
        id: "precinct-isolated-buildings-3d",
        type: "fill-extrusion",
        source: "precinct-isolated-buildings-source",
        paint: {
          "fill-extrusion-color": [
            "case",
            [">", ["coalesce", ["get", "height"], 14], 45],
            "#f59e0b",
            [">", ["coalesce", ["get", "height"], 14], 28],
            "#c084fc",
            [">", ["coalesce", ["get", "height"], 14], 16],
            "#38bdf8",
            "#64748b"
          ],
          "fill-extrusion-height": ["coalesce", ["get", "height"], 14],
          "fill-extrusion-base": 0,
          "fill-extrusion-opacity": 0.95
        }
      });

      // Initial precinct isolation if area is selected
      updatePrecinctIsolatedBuildings(map, initialLat, initialLon, initialRadiusM, true);
    });

    // Camera Telemetry Listener
    map.on("move", () => {
      const center = map.getCenter();
      const zoom = map.getZoom();
      const pitch = map.getPitch();
      const bearing = map.getBearing();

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

      if (isDrawingPlotRef.current) {
        const current = plotCornersRef.current;
        if (current.length < 4) {
          const next = [...current, [lon, lat] as [number, number]];
          plotCornersRef.current = next;
          setPlotCorners(next);
          updatePlotDrawingSource(map, next);

          if (next.length === 4) {
            setIsDrawingPlot(false);
            isDrawingPlotRef.current = false;
            updatePlotDrawingSource(map, []);

            const validation = validatePolygonPlot(next);
            if (!validation.isValid) {
              setPlotPlacementAlert({
                type: validation.conflictType || "BUILDING",
                entityName: validation.conflictEntityName,
                message: `Cannot place plot here: ${validation.blockedReason}`,
                dataSource: validation.dataSource,
                statutoryRule: validation.statutoryRule,
                recommendation: validation.recommendation
              });
              setTimeout(() => setPlotPlacementAlert(null), 8000);
              return;
            }

            setPlotPlacementAlert(null);
            const avgLon = next.reduce((s, c) => s + c[0], 0) / 4;
            const avgLat = next.reduce((s, c) => s + c[1], 0) / 4;
            setSiteCoordinates({ lat: avgLat, lon: avgLon, elevation: 920 });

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
              storeys: buildingConfigRef.current.floors,
              height: buildingConfigRef.current.floors * 3.5,
              coordinates: next
            });

            updateActivePlotAndBuilding(map, customPlot, buildingConfigRef.current);

            evaluateSite(avgLat, avgLon, 920, {
              plotWidthFt: Math.round(Math.sqrt(poly.areaSqFt)),
              plotDepthFt: Math.round(Math.sqrt(poly.areaSqFt)),
              customCorners: next,
              roadWidthM: buildingConfigRef.current.roadWidthM,
              floors: buildingConfigRef.current.floors,
              buildingType: buildingConfigRef.current.buildingType
            }).then(setSiteEvaluation);
          }
        }
        return;
      }

      setSiteCoordinates({ lat, lon, elevation: 920 });
      siteCoordinatesRef.current = { lat, lon, elevation: 920 };
      setHasSelectedArea(true);
      if (isPickingSiteRef.current) {
        setIsPickingSite(false);
        isPickingSiteRef.current = false;
      }

      const circleSource = map.getSource("precinct-focus-circle") as maplibregl.GeoJSONSource;
      if (circleSource) {
        circleSource.setData(createCircleGeoJSON(lon, lat, focusRadiusMRef.current));
      }
      updateTreeSource(map, lat, lon, focusRadiusMRef.current);
      updatePrecinctIsolatedBuildings(map, lat, lon, focusRadiusMRef.current, true);

      const features = map.queryRenderedFeatures(e.point, { layers: ["precinct-isolated-buildings-3d", "building-3d"] });
      if (features && features.length > 0) {
        const feat = features[0];
        const p = feat.properties || {};
        const h = p.render_height || p.height || (p.levels ? p.levels * 3.5 : 18);
        const name = p.name || p.name_en || (h > 45 ? "Commercial High-Rise" : "Urban Structure");
        const typology = h > 45 ? "Commercial Skyscraper" : h > 25 ? "Commercial Complex" : "Residential / Mixed Use";
        const floors = p.levels ? Number(p.levels) : Math.max(1, Math.round(Number(h) / 3.5));

        const bldgData: SelectedBuildingData = {
          id: feat.id?.toString() || `bldg-${Date.now()}`,
          name,
          typology,
          heightM: Math.round(Number(h)),
          heightFt: Math.round(Number(h) * 3.28084),
          floors,
          footprintSqM: 350,
          footprintSqFt: 3767,
          gfaSqM: 350 * floors,
          gfaSqFt: 3767 * floors,
          elevationM: 920,
          lat,
          lon,
          zoning: h > 45 ? "Commercial Zone (C2)" : "Residential Precinct (R2)"
        };
        setSelectedBuilding(bldgData);

        setInspectorData({
          title: name,
          category: typology,
          height: Math.round(Number(h)),
          floors,
          elevation: 920,
          lat,
          lon,
          details: {
            "Data Source": "OpenFreeMap (openmaptiles / OpenStreetMap)",
            "Tile Format": "Vector Tiles (.pbf)",
            "Typology Zone": h > 45 ? "Commercial Zone" : "Residential Precinct"
          }
        });

        if (feat.geometry && (feat.geometry.type === "Polygon" || feat.geometry.type === "MultiPolygon")) {
          const selSource = map.getSource("selected-building-source") as maplibregl.GeoJSONSource;
          if (selSource) {
            selSource.setData({
              type: "FeatureCollection",
              features: [{
                type: "Feature",
                properties: {},
                geometry: feat.geometry
              }]
            });
          }
        }
      } else {
        setSelectedBuilding(null);
        const selSource = map.getSource("selected-building-source") as maplibregl.GeoJSONSource;
        if (selSource) {
          selSource.setData({ type: "FeatureCollection", features: [] });
        }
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
      map.remove();
    };
  }, [
    initialLat,
    initialLon,
    initialRadiusM,
    applyBuildingColorTheme,
    createCircleGeoJSON,
    updateTreeSource,
    updatePlotDrawingSource,
    updateActivePlotAndBuilding,
    updatePrecinctIsolatedBuildings
  ]);

  // Synchronize layer visibility toggles with MapLibre GL
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;

    if (map.getLayer("building-3d")) {
      map.setLayoutProperty("building-3d", "visibility", layers.buildings && viewMode === "3D" && !hasSelectedArea ? "visible" : "none");
    }
    if (map.getLayer("precinct-isolated-buildings-3d")) {
      map.setLayoutProperty("precinct-isolated-buildings-3d", "visibility", layers.buildings && viewMode === "3D" && hasSelectedArea ? "visible" : "none");
    }
    if (map.getLayer("building")) {
      map.setLayoutProperty("building", "visibility", layers.buildings && viewMode === "2D" ? "visible" : "none");
    }
    if (map.getLayer("tree-canopy")) {
      map.setLayoutProperty("tree-canopy", "visibility", layers.trees ? "visible" : "none");
    }
    if (map.getLayer("tree-shadow")) {
      map.setLayoutProperty("tree-shadow", "visibility", layers.trees ? "visible" : "none");
    }
    if (map.getLayer("metro-viaduct-layer")) {
      map.setLayoutProperty("metro-viaduct-layer", "visibility", layers.metro ? "visible" : "none");
    }
    if (map.getLayer("metro-stations-layer")) {
      map.setLayoutProperty("metro-stations-layer", "visibility", layers.metro ? "visible" : "none");
    }
  }, [layers.buildings, layers.trees, layers.metro, viewMode, hasSelectedArea]);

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
  const handleFlyToHome = () => flyToLocation(12.8450, 77.6675, 1400, 50, 25);

  return (
    <div className="relative w-full h-full bg-[#121214] overflow-hidden select-none">
      {/* MapLibre WebGL Canvas Container */}
      <div ref={mapContainerRef} className="absolute inset-0 w-full h-full" />

      {/* Loading HUD */}
      {loading && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#121214]/90 backdrop-blur-md">
          <div className="flex flex-col items-center gap-3 text-zinc-300">
            <div className="w-10 h-10 border-2 border-amber-500/40 border-t-amber-400 rounded-full animate-spin" />
            <span className="text-sm font-medium tracking-wide">{loadingMessage}</span>
            <span className="text-xs text-zinc-500 font-mono">Fetching .pbf vector tiles from tiles.openfreemap.org</span>
          </div>
        </div>
      )}

      {/* Conflict / Placement Alert Toast */}
      {plotPlacementAlert && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 max-w-md bg-zinc-900/95 border border-amber-500/80 rounded-xl px-5 py-3 shadow-2xl backdrop-blur-md flex items-start gap-3 animate-in fade-in slide-in-from-top-4 duration-200">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs">
            <div className="font-bold text-amber-300">{plotPlacementAlert.message}</div>
            {plotPlacementAlert.statutoryRule && (
              <div className="text-zinc-400 mt-1 font-mono text-[11px]">{plotPlacementAlert.statutoryRule}</div>
            )}
            {plotPlacementAlert.recommendation && (
              <div className="text-zinc-300 mt-1 text-[11px]">{plotPlacementAlert.recommendation}</div>
            )}
          </div>
          <button onClick={() => setPlotPlacementAlert(null)} className="text-zinc-400 hover:text-white ml-auto">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Archimaps Studio Overlay */}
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
            updateTreeSource(map, siteCoordinatesRef.current.lat, siteCoordinatesRef.current.lon, r);
            updatePrecinctIsolatedBuildings(map, siteCoordinatesRef.current.lat, siteCoordinatesRef.current.lon, r, hasSelectedArea);
          }
        }}
        onFlyToLocation={flyToLocation}
        onOpen3DModeling={() => setShowUrbanStudio(true)}
        onOpenArchiInspector={() => setShowArchiInspector(true)}
        onOpenSolarClimate={() => setShowArchiMap(true)}
        onOpenExplodedStudio={() => handleToggleExplode(true)}
        onToggleExplode={handleToggleExplode}
        isExploded={isExploded}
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
          setSelectedBuilding(null);
          handleClearPlot();
          const map = mapRef.current;
          if (map) {
            updatePrecinctIsolatedBuildings(map, siteCoordinatesRef.current.lat, siteCoordinatesRef.current.lon, focusRadiusMRef.current, false);
            const circleSource = map.getSource("precinct-focus-circle") as maplibregl.GeoJSONSource;
            if (circleSource) {
              circleSource.setData({ type: "FeatureCollection", features: [] });
            }
          }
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
        onUpdateBuildingConfig={handleUpdateBuildingConfig}
        siteEvaluation={siteEvaluation}
        selectedBuilding={selectedBuilding}
        onClearSelectedBuilding={() => {
          setSelectedBuilding(null);
          const selSource = mapRef.current?.getSource("selected-building-source") as maplibregl.GeoJSONSource;
          if (selSource) selSource.setData({ type: "FeatureCollection", features: [] });
        }}
        onAdoptBuildingAsPlot={handleAdoptBuildingAsPlot}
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

      {/* Clean Bottom Attribution & Telemetry Bar */}
      <div className="absolute bottom-2 left-4 right-4 z-20 pointer-events-none flex items-center justify-between gap-4 overflow-hidden">
        {/* Attribution Pill */}
        <div className="pointer-events-auto hidden sm:flex items-center gap-2 bg-[#121214]/95 backdrop-blur-md px-3 py-1 rounded-md border border-[#27272a] text-[10px] text-zinc-300 font-mono shadow-md shrink-0 select-none">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0 animate-pulse" />
          <span className="truncate max-w-[320px] lg:max-w-none">
            OpenFreeMap © OpenMapTiles · MapLibre GL · © OpenStreetMap
          </span>
          {onSwitchToCesium && (
            <button
              onClick={() => onSwitchToCesium(siteCoordinatesRef.current, focusRadiusMRef.current)}
              className="ml-2 px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white border border-zinc-700 text-[9px] transition cursor-pointer"
              title="Switch to Cesium Satellite 3D Globe"
            >
              🛰️ Satellite (Cesium)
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

      {/* Three.js Exploded View Studio (matching Cesium & Naksha 3D Rinu standard) */}
      {showExplodedStudio && (
        <ExplodedDiagramStudio
          isOpen={showExplodedStudio}
          onClose={() => {
            setShowExplodedStudio(false);
            setIsExploded(false);
            isExplodedRef.current = false;
          }}
          centerLon={siteCoordinates.lon}
          centerLat={siteCoordinates.lat}
          siteRadiusM={focusRadiusM}
          siteName="Selected Bengaluru Precinct"
          initialPreset="14"
        />
      )}
    </div>
  );
}
