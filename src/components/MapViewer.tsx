"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  LayerState,
  BaseMapStyle,
  Mesh3DSource,
  BuildingTextureMode,
  ImportedLayer
} from "@/types/map";
import { BENGALURU_3D_LANDMARKS } from "@/data/bengaluru-3d-landmarks";
import Sidebar from "@/components/Sidebar";
import SearchBar from "@/components/SearchBar";
import NavigationControls from "@/components/NavigationControls";
import StatusBar from "@/components/StatusBar";
import TokenModal from "@/components/TokenModal";

const CESIUM_EVAL_TOKEN = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJub25jZSI6Im01MDBjRTVZclBWTmwycGsiLCJqdGkiOiI3NGFjZmI5MS01MDAwLTQwZTktOTlkMC01OTJkN2E2MmQ5OTgiLCJpZCI6MjU5LCJzdWIiOiJDZXNpdW1KUyIsImlzcyI6Imh0dHBzOi8vYXBpLmNlc2l1bS5jb20iLCJhdWQiOiIxLjE0NiBSZWxlYXNlIC0gRGVsZXRlIG9uIERlY2VtYmVyIDEsIDIwMjYiLCJpYXQiOjE3OTAzMTMyMTJ9.4CskcFdVNW5VgLW2iBnYt2GIW2Yl9Q5u6T8gSRK4rkU";

function loadCesium(): Promise<any> {
  if (typeof window === "undefined") return Promise.resolve(null);
  window.CESIUM_BASE_URL = "/cesium";

  // Ensure widgets.css is linked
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

function createSatelliteProjectedShader(Cesium: any) {
  return new Cesium.CustomShader({
    mode: Cesium.CustomShaderMode.MODIFY_MATERIAL,
    lightingModel: Cesium.LightingModel.PBR,
    uniforms: {
      u_satelliteOrtho: {
        type: Cesium.UniformType.SAMPLER_2D,
        value: new Cesium.TextureUniform({
          url: "/textures/bengaluru_satellite_ortho.jpg"
        })
      },
      u_satBbox: {
        type: Cesium.UniformType.VEC4,
        value: new Cesium.Cartesian4(
          77.51953125,
          12.897489183755894,
          77.6953125,
          13.047372256948778
        )
      }
    },
    fragmentShaderText: `
      void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial material) {
        vec3 posWC = fsInput.attributes.positionWC;
        float lon = atan(posWC.y, posWC.x);
        float p = length(posWC.xy);
        float lat = atan(posWC.z, p);
        
        float lonDeg = degrees(lon);
        float latDeg = degrees(lat);
        
        float u = (lonDeg - u_satBbox.x) / (u_satBbox.z - u_satBbox.x);
        float v = (u_satBbox.w - latDeg) / (u_satBbox.w - u_satBbox.y);
        
        vec4 satTex = vec4(0.70, 0.68, 0.65, 1.0);
        if (u >= 0.0 && u <= 1.0 && v >= 0.0 && v <= 1.0) {
          satTex = texture(u_satelliteOrtho, vec2(u, v));
        }
        
        vec3 normalEC = normalize(fsInput.attributes.normalEC);
        vec3 normalWC = normalize(mat3(czm_inverseView) * normalEC);
        vec3 upWC = normalize(posWC);
        float dotUp = dot(normalWC, upWC);
        
        // Invariant rooftop detector (1.0 = roof facing sky, 0.0 = vertical wall)
        float isRoof = smoothstep(0.40, 0.85, dotUp);
        
        // Exact real satellite photo pixels projected directly onto rooftops!
        vec3 roofColor = satTex.rgb * 1.15;
        
        // Extruded vertical walls inherit building base satellite color shaded with depth
        vec3 wallBaseColor = satTex.rgb * 0.75;
        float verticalRib = abs(fract(posWC.z * 0.25) - 0.5) * 2.0;
        vec3 wallColor = mix(wallBaseColor, wallBaseColor * 0.85, verticalRib * 0.25);
        
        material.diffuse = mix(wallColor, roofColor, isRoof);
        material.roughness = mix(0.35, 0.85, isRoof);
        material.specular = vec3(mix(0.35, 0.05, isRoof));
      }
    `
  });
}

function createPBRShader(Cesium: any) {
  return new Cesium.CustomShader({
    mode: Cesium.CustomShaderMode.MODIFY_MATERIAL,
    lightingModel: Cesium.LightingModel.PBR,
    fragmentShaderText: `
      void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial material) {
        vec3 normalEC = normalize(fsInput.attributes.normalEC);
        float isRoof = clamp(normalEC.z * 1.6, 0.0, 1.0);
        vec3 roofColor = vec3(0.70, 0.68, 0.65);
        vec3 facadeColor = vec3(0.32, 0.38, 0.46);
        material.diffuse = mix(facadeColor, roofColor, isRoof);
        material.roughness = mix(0.3, 0.85, isRoof);
        material.specular = vec3(mix(0.5, 0.1, isRoof));
      }
    `
  });
}

export default function MapViewer() {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<any>(null);
  const cesiumRef = useRef<any>(null);

  // Data source & primitive references for layers
  const osmBuildingsRef = useRef<any>(null);
  const custom3DBuildingsDataSourceRef = useRef<any>(null);
  const lakesDataSourceRef = useRef<any>(null);
  const roadsDataSourceRef = useRef<any>(null);
  const drainsDataSourceRef = useRef<any>(null);
  const pinDataSourceRef = useRef<any>(null);
  const baseImageryLayerRef = useRef<any>(null);
  const google3DTilesetRef = useRef<any>(null);

  // Component state
  const [loading, setLoading] = useState(true);
  const [loadingMessage, setLoadingMessage] = useState("Initializing Cesium 3D Engine...");
  const [hasIonToken, setHasIonToken] = useState(false);
  const [tokenModalOpen, setTokenModalOpen] = useState(false);
  const [importedLayers, setImportedLayers] = useState<ImportedLayer[]>([]);
  const [meshSource, setMeshSource] = useState<Mesh3DSource>("osm");
  const [buildingTextureMode, setBuildingTextureMode] = useState<BuildingTextureMode>("satellite");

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
    roads: true,
    lakes: true,
    drains: true,
    terrain: true
  });

  const [baseMap, setBaseMap] = useState<BaseMapStyle>("aerial");

  // Read stored or env Cesium Ion token, with fallback to official eval token
  const getCesiumToken = useCallback(() => {
    if (typeof window === "undefined") return CESIUM_EVAL_TOKEN;
    const local = localStorage.getItem("bengaluru_cesium_ion_token");
    if (local && local.trim()) return local.trim();
    const envToken = process.env.NEXT_PUBLIC_CESIUM_ION_TOKEN;
    if (envToken && envToken.trim()) return envToken.trim();
    return CESIUM_EVAL_TOKEN;
  }, []);

  // Switch between 3D Building Texturing modes (Satellite Extruded, PBR Glass, Neutral)
  const handleSwitchBuildingTextureMode = useCallback((mode: BuildingTextureMode) => {
    const osmBuildings = osmBuildingsRef.current;
    const Cesium = cesiumRef.current;
    if (!osmBuildings || !Cesium) return;

    if (mode === "satellite") {
      osmBuildings.customShader = createSatelliteProjectedShader(Cesium);
    } else if (mode === "pbr") {
      osmBuildings.customShader = createPBRShader(Cesium);
    } else {
      osmBuildings.customShader = undefined;
      osmBuildings.style = new Cesium.Cesium3DTileStyle({
        color: "color('#d4d4d8')"
      });
    }
    setBuildingTextureMode(mode);
  }, []);

  // Update base map imagery
  const applyBaseMap = useCallback(async (style: BaseMapStyle) => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!viewer || !Cesium) return;

    try {
      viewer.imageryLayers.removeAll();

      if (style === "aerial") {
        // High-resolution Esri World Imagery (reliable satellite tile service)
        const provider = new Cesium.UrlTemplateImageryProvider({
          url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
          maximumLevel: 19,
          credit: "© Esri, Maxar, Earthstar Geographics"
        });
        baseImageryLayerRef.current = viewer.imageryLayers.add(new Cesium.ImageryLayer(provider));
      } else {
        // OpenStreetMap Standard tiles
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

  // Switch between Cesium OSM 3D Buildings and Google Photorealistic 3D Tiles
  const handleSwitchMeshSource = useCallback(async (source: Mesh3DSource) => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!viewer || !Cesium) return;

    try {
      if (source === "google") {
        if (osmBuildingsRef.current) osmBuildingsRef.current.show = false;
        if (custom3DBuildingsDataSourceRef.current) custom3DBuildingsDataSourceRef.current.show = false;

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
        if (custom3DBuildingsDataSourceRef.current) custom3DBuildingsDataSourceRef.current.show = layers.buildings;
      }
      setMeshSource(source);
    } catch (err) {
      console.warn("Google 3D Tiles error:", err);
      setLoading(false);
      alert("Could not initialize Google Photorealistic 3D Tiles: " + ((err as any)?.message || "Network error"));
    }
  }, [layers.buildings]);

  // Initialize Cesium
  useEffect(() => {
    let viewer: any = null;
    let isMounted = true;

    async function initCesium() {
      if (!containerRef.current) return;

      setLoadingMessage("Configuring 3D environment & projection...");
      const Cesium = await loadCesium();
      cesiumRef.current = Cesium;

      if (!isMounted || !containerRef.current) return;

      const userToken = getCesiumToken();
      if (userToken) {
        Cesium.Ion.defaultAccessToken = userToken;
      }
      setHasIonToken(Boolean(Cesium.Ion.defaultAccessToken));

      // 1. Prepare Terrain BEFORE creating Viewer so all geometry & tilesets share the exact same ground elevation (920m)
      setLoadingMessage("Configuring terrain & elevation model...");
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

      // Base imagery provider: High-resolution satellite aerial
      const initialProvider = new Cesium.UrlTemplateImageryProvider({
        url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        maximumLevel: 19,
        credit: "© Esri, Maxar, Earthstar Geographics"
      });

      // Configure Cesium Viewer with terrain already attached from frame 0
      viewer = new Cesium.Viewer(containerRef.current, {
        animation: false,
        timeline: false,
        fullscreenButton: false,
        homeButton: false,
        navigationHelpButton: false,
        sceneModePicker: false,
        geocoder: false,
        baseLayerPicker: false,
        infoBox: true,
        selectionIndicator: false,
        terrainProvider: initialTerrain,
        baseLayer: new Cesium.ImageryLayer(initialProvider),
        shouldAnimate: false
      });
      viewerRef.current = viewer;
      baseImageryLayerRef.current = viewer.imageryLayers.get(0);

      // Disable default lighting darkness for clear inspection and enable depth testing
      viewer.scene.globe.enableLighting = false;
      viewer.scene.highDynamicRange = true;
      viewer.scene.globe.depthTestAgainstTerrain = true;

      // 2. Add Cesium OSM 3D Buildings - Extrudes and projects real satellite imagery onto every building in Bengaluru!
      setLoadingMessage("Mapping every building in Bengaluru with extruded satellite imagery...");
      try {
        const osmBuildings = await Cesium.createOsmBuildingsAsync();
        osmBuildings.customShader = createSatelliteProjectedShader(Cesium);
        viewer.scene.primitives.add(osmBuildings);
        osmBuildingsRef.current = osmBuildings;
      } catch (err) {
        console.warn("Cesium OSM Buildings load failed:", err);
      }

      // 3. Add Landmark Callout Labels (anchored firmly to the top of landmarks without duplicate overlapping box geometry)
      const landmarkLabelsDS = new Cesium.CustomDataSource("bengaluru-3d-landmarks");
      BENGALURU_3D_LANDMARKS.forEach((item) => {
        const center = item.coordinates[0];
        landmarkLabelsDS.entities.add({
          name: item.name,
          position: Cesium.Cartesian3.fromDegrees(center[0], center[1], item.extrudedHeight + 15),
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
          },
          description: `<div style="font-family: sans-serif; font-size: 13px; line-height: 1.5; color: #222;">
            <p><strong>Type:</strong> ${item.type}</p>
            <p><strong>Height:</strong> ${item.extrudedHeight} meters</p>
            <p>${item.description || ""}</p>
          </div>`
        });
      });
      await viewer.dataSources.add(landmarkLabelsDS);
      custom3DBuildingsDataSourceRef.current = landmarkLabelsDS;

      // 4. Load Bengaluru Lakes
      setLoadingMessage("Loading lakes and water bodies...");
      try {
        const lakesDS = await Cesium.GeoJsonDataSource.load("/data/bengaluru_lakes.geojson", {
          clampToGround: true
        });
        lakesDS.entities.values.forEach((entity: any) => {
          if (entity.polygon) {
            entity.polygon.classificationType = Cesium.ClassificationType.BOTH;
            entity.polygon.heightReference = Cesium.HeightReference.CLAMP_TO_GROUND;
            entity.polygon.material = Cesium.Color.fromCssColorString("#0284c7").withAlpha(0.75);
            entity.polygon.outline = false;
          }
        });
        await viewer.dataSources.add(lakesDS);
        lakesDataSourceRef.current = lakesDS;
      } catch (err) {
        console.warn("Failed to load lakes geojson:", err);
      }

      // 5. Load Bengaluru Stormwater Drains (Rajakaluves)
      setLoadingMessage("Loading stormwater drain networks...");
      try {
        const drainsDS = await Cesium.GeoJsonDataSource.load("/data/bengaluru_stormwater_drains.geojson", {
          clampToGround: true
        });
        drainsDS.entities.values.forEach((entity: any) => {
          if (entity.polyline) {
            entity.polyline.clampToGround = true;
            entity.polyline.classificationType = Cesium.ClassificationType.TERRAIN;
            entity.polyline.material = Cesium.Color.fromCssColorString("#06b6d4");
            entity.polyline.width = 5.0;
          }
        });
        await viewer.dataSources.add(drainsDS);
        drainsDataSourceRef.current = drainsDS;
      } catch (err) {
        console.warn("Failed to load stormwater drains geojson:", err);
      }

      // 6. Load Bengaluru Roads
      setLoadingMessage("Loading arterial road networks...");
      try {
        const roadsDS = await Cesium.GeoJsonDataSource.load("/data/bengaluru_roads.geojson", {
          clampToGround: true
        });
        roadsDS.entities.values.forEach((entity: any) => {
          if (entity.polyline) {
            entity.polyline.clampToGround = true;
            entity.polyline.classificationType = Cesium.ClassificationType.TERRAIN;
            entity.polyline.material = Cesium.Color.fromCssColorString("#f59e0b");
            entity.polyline.width = 4.0;
          }
        });
        await viewer.dataSources.add(roadsDS);
        roadsDataSourceRef.current = roadsDS;
      } catch (err) {
        console.warn("Failed to load roads geojson:", err);
      }

      // 7. Pin data source for search selections
      const pinDS = new Cesium.CustomDataSource("search-pins");
      await viewer.dataSources.add(pinDS);
      pinDataSourceRef.current = pinDS;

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
          // ignore transient math errors during fast drag
        }
      });

      // Fly to initial camera target: Central Bengaluru (Vidhana Soudha / CBD area)
      viewer.camera.flyTo({
        destination: Cesium.Cartesian3.fromDegrees(77.5907, 12.9720, 1600),
        orientation: {
          heading: Cesium.Math.toRadians(35.0),
          pitch: Cesium.Math.toRadians(-28.0),
          roll: 0.0
        },
        duration: 2.0,
        complete: () => {
          if (isMounted) setLoading(false);
        }
      });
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
      if (osmBuildingsRef.current) {
        osmBuildingsRef.current.show = nextState;
      }
      if (custom3DBuildingsDataSourceRef.current) {
        custom3DBuildingsDataSourceRef.current.show = nextState;
      }
    } else if (layerKey === "lakes") {
      if (lakesDataSourceRef.current) {
        lakesDataSourceRef.current.show = nextState;
      }
    } else if (layerKey === "roads") {
      if (roadsDataSourceRef.current) {
        roadsDataSourceRef.current.show = nextState;
      }
    } else if (layerKey === "drains") {
      if (drainsDataSourceRef.current) {
        drainsDataSourceRef.current.show = nextState;
      }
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

  // Camera Fly-To function
  const flyToLocation = useCallback((
    lat: number,
    lon: number,
    height = 1500,
    pitch = -35,
    heading = 0
  ) => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!viewer || !Cesium) return;

    // Place indicator pin on location
    if (pinDataSourceRef.current) {
      pinDataSourceRef.current.entities.removeAll();
      pinDataSourceRef.current.entities.add({
        position: Cesium.Cartesian3.fromDegrees(lon, lat, 0),
        point: {
          pixelSize: 10,
          color: Cesium.Color.fromCssColorString("#ef4444"),
          outlineColor: Cesium.Color.WHITE,
          outlineWidth: 2,
          disableDepthTestDistance: Number.POSITIVE_INFINITY
        }
      });
    }

    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(lon, lat, height),
      orientation: {
        heading: Cesium.Math.toRadians(heading),
        pitch: Cesium.Math.toRadians(pitch),
        roll: 0.0
      },
      duration: 1.8
    });
  }, []);

  // Quick camera focus on specific infrastructure layer
  const handleFocusLayer = useCallback((layerKey: keyof LayerState) => {
    if (layerKey === "buildings") {
      flyToLocation(12.9720, 77.5907, 1400, -28, 35);
    } else if (layerKey === "roads") {
      flyToLocation(12.9170, 77.6230, 2400, -35, 0);
    } else if (layerKey === "lakes") {
      flyToLocation(12.9550, 77.6500, 3200, -42, 45);
    } else if (layerKey === "drains") {
      flyToLocation(12.9450, 77.6440, 2200, -38, 30);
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
    const Cesium = cesiumRef.current;
    if (!viewer || !Cesium) return;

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
        // GeoJSON or JSON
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

      // Automatically fly camera to uploaded layer
      viewer.flyTo(ds, {
        duration: 1.5,
        offset: new Cesium.HeadingPitchRange(0, Cesium.Math.toRadians(-45), 0)
      });
    } catch (err) {
      console.error("Failed to load GIS file:", err);
      alert(`Could not load ${name}. Please verify that the file format is valid GeoJSON or KML.`);
    }
  }, []);

  // Load pre-configured sample files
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

      {/* Sidebar with GIS layer toggles and file import */}
      <Sidebar
        layers={layers}
        onToggleLayer={handleToggleLayer}
        onFocusLayer={handleFocusLayer}
        baseMap={baseMap}
        onChangeBaseMap={applyBaseMap}
        meshSource={meshSource}
        onSwitchMeshSource={handleSwitchMeshSource}
        buildingTextureMode={buildingTextureMode}
        onSwitchBuildingTextureMode={handleSwitchBuildingTextureMode}
        importedLayers={importedLayers}
        onToggleImportedLayer={handleToggleImportedLayer}
        onRemoveImportedLayer={handleRemoveImportedLayer}
        onFlyToImportedLayer={handleFlyToImportedLayer}
        onFileUpload={handleFileUpload}
        onLoadSample={handleLoadSample}
        onSelectLocation={flyToLocation}
        onOpenTokenModal={() => setTokenModalOpen(true)}
        hasIonToken={hasIonToken}
      />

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
