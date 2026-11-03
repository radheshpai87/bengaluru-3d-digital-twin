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
import ArchiMapStudioOverlay from "@/components/ArchiMapStudioOverlay";
import ArchiMapInspectorPanel from "@/components/ArchiMapInspectorPanel";
import ArchiMapSiteAnalysis from "@/components/ArchiMapSiteAnalysis";
import UrbanExportStudio from "@/components/UrbanExportStudio";
import ExplodedDiagramStudio from "@/components/ExplodedDiagramStudio";
import { generateBengaluruUrbanTrees } from "@/utils/urban-3d-generator";
import { PenTool, RotateCcw } from "lucide-react";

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

  // Toggle Exploded Axonometric Strata View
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
    setHasSelectedArea(true);
    updateTreeSource(map, lat, lon, focusRadiusMRef.current);
  }, [updateTreeSource]);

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
          if (next.length === 4) {
            setIsDrawingPlot(false);
            isDrawingPlotRef.current = false;
            const avgLon = next.reduce((s, c) => s + c[0], 0) / 4;
            const avgLat = next.reduce((s, c) => s + c[1], 0) / 4;
            setSiteCoordinates({ lat: avgLat, lon: avgLon, elevation: 920 });
          }
        }
        return;
      }

      setSiteCoordinates({ lat, lon, elevation: 920 });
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
      map.remove();
    };
  }, [initialLat, initialLon, initialRadiusM, applyBuildingColorTheme, createCircleGeoJSON, updateTreeSource]);

  // Synchronize layer visibility toggles with MapLibre GL
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;

    if (map.getLayer("building-3d")) {
      map.setLayoutProperty("building-3d", "visibility", layers.buildings && viewMode === "3D" ? "visible" : "none");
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
  }, [layers.buildings, layers.trees, viewMode]);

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
          }
        }}
        onFlyToLocation={flyToLocation}
        onOpen3DModeling={() => setShowUrbanStudio(true)}
        onOpenArchiInspector={() => setShowArchiInspector(true)}
        onOpenSolarClimate={() => setShowArchiMap(true)}
        onOpenExplodedStudio={() => setShowExplodedStudio(true)}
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

      {/* Dedicated Three.js Exploded View Studio */}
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
          siteName="Selected OpenFreeMap 3D Site"
          initialPreset="14"
        />
      )}
    </div>
  );
}
