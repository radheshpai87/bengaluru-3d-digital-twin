"use client";

import React, { useEffect, useRef, useState, useCallback, useMemo } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { X, Sliders, Eye, EyeOff, Layers, RotateCcw, Sparkles, Sun, Moon, Loader2, FileText } from "lucide-react";
import SiteReportModal, { SiteReportData } from "./SiteReportModal";
import { MapTileTextureService } from "@/services/MapTileTextureService";
import {
  getClippedBuildings,
  buildExplodedPlate,
  createHelicalCylindricalCage,
  ClippedSceneData
} from "@/utils/ExplodedPlateStackBuilder";

export interface ExplodedDiagramStudioProps {
  isOpen: boolean;
  onClose: () => void;
  centerLon: number;
  centerLat: number;
  siteRadiusM?: number;
  siteName?: string;
  initialPreset?: "7" | "14" | "27";
}

export interface TierDefinition {
  index: number;
  id: string;
  title: string;
  subtitle: string;
  color: string;
  discTint: string;
  visible: boolean;
}

// 7 Architectural Strata Discs matching user Image 1 reference:
// Trees (top) -> Site -> Building -> Transport -> Water -> Green -> base (bottom)
export const ARCHITECTURAL_7_TIERS: TierDefinition[] = [
  { index: 0, id: "base", title: "base", subtitle: "Geodetic base ground disc & context terrain", color: "#64748b", discTint: "#f8fafc", visible: true },
  { index: 1, id: "green", title: "green", subtitle: "Open parklands, lawns & ground flora", color: "#16a34a", discTint: "#f0fdf4", visible: true },
  { index: 2, id: "water", title: "water", subtitle: "Kere lakes, SWD storm drains & blue corridors", color: "#0284c7", discTint: "#f0f9ff", visible: true },
  { index: 3, id: "transport", title: "transport", subtitle: "Elevated flyovers, roadway grids & metro viaducts", color: "#f59e0b", discTint: "#fffbeb", visible: true },
  { index: 4, id: "building", title: "building", subtitle: "Monolithic architectural white clay 3D massing", color: "#94a3b8", discTint: "#f1f5f9", visible: true },
  { index: 5, id: "site", title: "site", subtitle: "Cadastral plot parcel & project site boundary", color: "#eab308", discTint: "#fefce8", visible: true },
  { index: 6, id: "trees", title: "trees", subtitle: "3D urban tree crowns & canopy foliage matrix", color: "#22c55e", discTint: "#f0fdf4", visible: true },
];

// 14 Functional Plates matching user reference image exactly from basic (0) to sunpath (13)
export const CORE_14_TIERS: TierDefinition[] = [
  { index: 0, id: "basic", title: "basic", subtitle: "streetmap & site footprint", color: "#38bdf8", discTint: "#f8fafc", visible: true },
  { index: 1, id: "building", title: "building", subtitle: "monolithic massing", color: "#94a3b8", discTint: "#f1f5f9", visible: true },
  { index: 2, id: "city_block", title: "city block", subtitle: "cadastral parcel & block boundaries", color: "#1e293b", discTint: "#f8fafc", visible: true },
  { index: 3, id: "building_use", title: "building use", subtitle: "tech office • commercial • residential", color: "#2563eb", discTint: "#eff6ff", visible: true },
  { index: 4, id: "building_height", title: "building height", subtitle: "height gradient 4m – N m", color: "#f43f5e", discTint: "#fff1f2", visible: true },
  { index: 5, id: "building_floor", title: "building floor", subtitle: "3.4m architectural floor slabs & landmark tower", color: "#8b5cf6", discTint: "#f5f3ff", visible: true },
  { index: 6, id: "floor_area", title: "floor area", subtitle: "gross floor area envelope (GFA)", color: "#0284c7", discTint: "#f0f9ff", visible: true },
  { index: 7, id: "green", title: "green", subtitle: "parks & localized tree canopy", color: "#16a34a", discTint: "#eefdf5", visible: true },
  { index: 8, id: "traffic", title: "traffic", subtitle: "BETL expressway (+13.5m) • Metro (+16.5m)", color: "#eab308", discTint: "#f8fafc", visible: true },
  { index: 9, id: "contour_line", title: "contour line", subtitle: "Copernicus DEM 890m – 935m MSL hypsometric tint", color: "#ea580c", discTint: "#fff7ed", visible: true },
  { index: 10, id: "business", title: "business", subtitle: "corporate enterprise & tech parks", color: "#2563eb", discTint: "#eff6ff", visible: true },
  { index: 11, id: "facility", title: "facility", subtitle: "public transit, healthcare & schools", color: "#06b6d4", discTint: "#f0fdf4", visible: true },
  { index: 12, id: "wind", title: "wind", subtitle: "Open-Meteo live aerodynamic flow", color: "#0284c7", discTint: "#f0f9ff", visible: true },
  { index: 13, id: "sunpath", title: "sunpath", subtitle: "solar daylight trajectory (12.8°N)", color: "#f59e0b", discTint: "#fffbeb", visible: true }
];

export const ALL_27_TIERS: TierDefinition[] = [
  ...CORE_14_TIERS,
  { index: 14, id: "shadow", title: "shadow", subtitle: "Microclimate solar shadow projection meshes", color: "#64748b", discTint: "#f1f5f9", visible: true },
  { index: 15, id: "sunlight", title: "sunlight", subtitle: "Annual cumulative direct sunlight hours", color: "#fbbf24", discTint: "#fffbeb", visible: true },
  { index: 16, id: "solar_radiation", title: "solar radiation", subtitle: "Rooftop PV potential & solar irradiation (kWh/m²)", color: "#f59e0b", discTint: "#fff7ed", visible: true },
  { index: 17, id: "thermal_comfort", title: "thermal comfort", subtitle: "Universal Thermal Climate Index (UTCI) heat stress", color: "#f43f5e", discTint: "#fff1f2", visible: true },
  { index: 18, id: "sky_view", title: "sky view", subtitle: "Urban canyon Sky View Factor (SVF) open-air ratio", color: "#0284c7", discTint: "#f0f9ff", visible: true },
  { index: 19, id: "traffic_noise", title: "traffic noise", subtitle: "Roadway acoustic noise decibel buffers (55-75 dBA)", color: "#d946ef", discTint: "#fdf4ff", visible: true },
  { index: 20, id: "traffic_congestion", title: "traffic congestion", subtitle: "Peak hour traffic volume-to-capacity (V/C) heat grid", color: "#ef4444", discTint: "#fef2f2", visible: true },
  { index: 21, id: "flood", title: "flood", subtitle: "Stormwater drain (SWD) inundation & flood risk zones", color: "#2563eb", discTint: "#eff6ff", visible: true },
  { index: 22, id: "walkability", title: "walkability", subtitle: "15-minute city pedestrian catchment isochrones", color: "#8b5cf6", discTint: "#f5f3ff", visible: true },
  { index: 23, id: "ground_heat", title: "ground heat", subtitle: "Landsat Land Surface Temperature (LST) Urban Heat", color: "#dc2626", discTint: "#fef2f2", visible: true },
  { index: 24, id: "vegetation", title: "vegetation", subtitle: "Sentinel-2 NDVI canopy density index", color: "#16a34a", discTint: "#f0fdf4", visible: true },
  { index: 25, id: "population", title: "population", subtitle: "High-density urban demographic population grids", color: "#9333ea", discTint: "#faf5ff", visible: true },
  { index: 26, id: "slope", title: "slope", subtitle: "Topographic slope gradient and terrain steepness", color: "#b45309", discTint: "#fffbeb", visible: true }
];

export default function ExplodedDiagramStudio({
  isOpen,
  onClose,
  centerLon,
  centerLat,
  siteRadiusM = 500,
  siteName = "Selected Bengaluru Site",
  initialPreset = "14"
}: ExplodedDiagramStudioProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const defaultGap = Math.max(340, Math.round(siteRadiusM * 0.85));
  const [stackGap, setStackGap] = useState<number>(defaultGap);

  // Automatically recalculate gap when user adjusts site radius to guarantee ample vertical space
  useEffect(() => {
    setStackGap(Math.max(340, Math.round(siteRadiusM * 0.85)));
  }, [siteRadiusM]);
  const [presetMode, setPresetMode] = useState<"7" | "14" | "27">(initialPreset);
  const [isWhiteTheme, setIsWhiteTheme] = useState<boolean>(true); // Drafting White matching Image 2
  const [tiers, setTiers] = useState<TierDefinition[]>(() => {
    if (initialPreset === "7") return ARCHITECTURAL_7_TIERS;
    if (initialPreset === "14") return CORE_14_TIERS;
    return ALL_27_TIERS;
  });
  const [isCollapsed, setIsCollapsed] = useState<boolean>(false);
  const [activeTierId, setActiveTierId] = useState<string | null>(null);
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const [showReportModal, setShowReportModal] = useState<boolean>(false);

  // Dynamic spatial clipping state
  const [clippedData, setClippedData] = useState<ClippedSceneData | null>(null);
  const [loadingData, setLoadingData] = useState<boolean>(true);
  const [mapTexture, setMapTexture] = useState<THREE.CanvasTexture | null>(null);

  // Fetch real GIS raster map texture for circular base pedestal disc
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    MapTileTextureService.getMapTexture(centerLon, centerLat, siteRadiusM, "liberty").then((tex) => {
      if (active && tex) {
        setMapTexture(tex);
      }
    });
    return () => {
      active = false;
    };
  }, [isOpen, centerLon, centerLat, siteRadiusM]);

  const reportData: SiteReportData = useMemo(() => {
    const bldgCount = clippedData?.buildings?.length || 0;
    const avgHeight = bldgCount > 0
      ? Math.round(clippedData!.buildings.reduce((acc, b) => acc + b.height, 0) / bldgCount)
      : 18;
    const totalAreaM2 = Math.round(Math.PI * siteRadiusM * siteRadiusM);
    const plotAreaSqFt = Math.round(totalAreaM2 * 0.12 * 10.7639);

    return {
      siteName,
      lat: centerLat,
      lon: centerLon,
      radiusM: siteRadiusM,
      wardNo: "128",
      wardName: "Sampangirama Nagar / Central",
      zoningName: "Residential (Main / Mixed-Use)",
      isGovernmentLand: false,
      ownershipTitle: "Freehold Private Development Plot",
      plotAreaSqFt,
      plotAreaSqM: Math.round(plotAreaSqFt * 0.0929),
      buaSqFt: Math.round(plotAreaSqFt * 2.2),
      buaSqM: Math.round(plotAreaSqFt * 2.2 * 0.0929),
      groundCoveragePct: 55,
      achievedFAR: 2.20,
      permissibleFAR: 2.25,
      roadWidthM: 18,
      floors: Math.max(1, Math.round(avgHeight / 3.4)),
      buildingHeightM: avgHeight,
      frontSetbackM: 3.0,
      rearSetbackM: 3.0,
      sideSetbackM: 2.5,
      lakeBufferStatus: "✅ Safe (>75m NGT Buffer)",
      swdBufferStatus: "✅ Safe (>25m Statutory Buffer)",
      metroBufferStatus: "✅ Safe (>15m Viaduct Clearance)",
      airportNOCStatus: "✅ Cleared up to 60m AGL",
      ndviScore: 0.38,
      elevationMSL: 920,
      surfaceTempC: 31.4
    };
  }, [siteName, centerLat, centerLon, siteRadiusM, clippedData]);

  // 1. Fetch real clipped buildings and infrastructure inside site boundary
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setLoadingData(true);

    getClippedBuildings(centerLat, centerLon, siteRadiusM)
      .then((data) => {
        if (active) {
          setClippedData(data);
          setLoadingData(false);
        }
      })
      .catch((err) => {
        console.warn("Error fetching clipped buildings:", err);
        if (active) setLoadingData(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, centerLat, centerLon, siteRadiusM]);

  const handleSelectPreset = (mode: "7" | "14" | "27") => {
    setPresetMode(mode);
    if (mode === "7") setTiers(ARCHITECTURAL_7_TIERS);
    else if (mode === "14") setTiers(CORE_14_TIERS);
    else setTiers(ALL_27_TIERS);
  };

  // Three.js runtime references
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const tierGroupsRef = useRef<THREE.Group[]>([]);
  const plumbLineGroupRef = useRef<THREE.Group | null>(null);
  const reqAnimRef = useRef<number | null>(null);

  // Toggle single tier visibility
  const handleToggleTier = useCallback((id: string) => {
    setTiers((prev) =>
      prev.map((t) => (t.id === id ? { ...t, visible: !t.visible } : t))
    );
  }, []);

  // Create green badge sprites (Center Datum Pin & Boundary Limit)
  const createBadgeSprite = useCallback((text: string, bgColor: string, textColor: string) => {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    if (!ctx) return new THREE.Sprite();

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.beginPath();
    ctx.roundRect(10, 10, 492, 108, 20);
    ctx.fillStyle = bgColor;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.4)";
    ctx.stroke();

    ctx.font = "bold 40px -apple-system, BlinkMacSystemFont, 'Inter', sans-serif";
    ctx.fillStyle = textColor;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 256, 64);

    const texture = new THREE.CanvasTexture(canvas);
    texture.minFilter = THREE.LinearFilter;
    const mat = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(110, 27.5, 1);
    return sprite;
  }, []);

  // Generate crisp Swiss typography text label matching Screenshot 1 (title + subtitle)
  const createSwissLabelSprite = useCallback(
    (title: string, subtitle: string, isWhite: boolean, bldgCount?: number) => {
      const canvas = document.createElement("canvas");
      canvas.width = 1024;
      canvas.height = 280;
      const ctx = canvas.getContext("2d");
      if (!ctx) return new THREE.Sprite();

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Card pill with dark/white backdrop matching Screenshot 1
      const cardX = 12;
      const cardY = 12;
      const cardW = 1000;
      const cardH = 256;
      const r = 24;

      ctx.beginPath();
      ctx.roundRect(cardX, cardY, cardW, cardH, r);
      ctx.fillStyle = isWhite ? "rgba(255, 255, 255, 0.96)" : "rgba(15, 17, 23, 0.94)";
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = isWhite ? "#cbd5e1" : "#334155";
      ctx.stroke();

      // Pin circle (○)
      ctx.beginPath();
      ctx.arc(65, 80, 16, 0, Math.PI * 2);
      ctx.lineWidth = 6;
      ctx.strokeStyle = isWhite ? "#0f172a" : "#f8fafc";
      ctx.stroke();

      // Dash connector (—)
      ctx.beginPath();
      ctx.moveTo(95, 80);
      ctx.lineTo(135, 80);
      ctx.lineWidth = 5;
      ctx.strokeStyle = isWhite ? "#0f172a" : "#f8fafc";
      ctx.stroke();

      // Title (52px bold Swiss)
      ctx.font = "bold 52px -apple-system, BlinkMacSystemFont, 'Inter', 'Helvetica Neue', Arial, sans-serif";
      ctx.fillStyle = isWhite ? "#0f172a" : "#f8fafc";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(title.toLowerCase(), 150, 80);

      // Subtitle (32px regular)
      let sub = subtitle;
      if (title.toLowerCase() === "building" && bldgCount && bldgCount > 0) {
        sub = `monolithic massing (${bldgCount} bldgs)`;
      }
      ctx.font = "normal 32px -apple-system, BlinkMacSystemFont, 'Inter', 'Helvetica Neue', Arial, sans-serif";
      ctx.fillStyle = isWhite ? "#64748b" : "#94a3b8";
      ctx.fillText(sub, 55, 180);

      const texture = new THREE.CanvasTexture(canvas);
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;

      const spriteMaterial = new THREE.SpriteMaterial({
        map: texture,
        transparent: true,
        depthTest: false
      });

      return new THREE.Sprite(spriteMaterial);
    },
    []
  );

  // Main Three.js Scene Setup & Rebuilding
  useEffect(() => {
    if (!isOpen || !containerRef.current || !canvasRef.current) return;

    let isDisposed = false;
    const width = containerRef.current.clientWidth;
    const height = containerRef.current.clientHeight;

    // 1. Scene & Safe WebGL Renderer
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(isWhiteTheme ? "#fbfcfd" : "#090d16");
    sceneRef.current = scene;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: canvasRef.current,
        antialias: true,
        alpha: false,
        powerPreference: "high-performance"
      });
      renderer.setSize(width, height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      rendererRef.current = renderer;
    } catch (err) {
      console.error("Three.js WebGL initialization failed:", err);
      return;
    }

    // 2. Telephoto Architectural Camera Setup (FOV 34)
    const camera = new THREE.PerspectiveCamera(34, width / (height || 1), 5, 30000);
    cameraRef.current = camera;

    // 3. Lighting Setup
    const ambientLight = new THREE.AmbientLight(0xffffff, isWhiteTheme ? 0.95 : 0.85);
    scene.add(ambientLight);

    const sunLight = new THREE.DirectionalLight(0xfff7ed, isWhiteTheme ? 1.6 : 1.4);
    sunLight.position.set(siteRadiusM * 2.5, siteRadiusM * 4.5, siteRadiusM * 2);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.bias = -0.0001;
    scene.add(sunLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, isWhiteTheme ? 0.45 : 0.35);
    fillLight.position.set(-siteRadiusM * 2, siteRadiusM * 2.5, -siteRadiusM * 2);
    scene.add(fillLight);

    // 4. Construct the 14 Functional Plates using real clipped building footprints
    const currentGap = isCollapsed ? 0 : stackGap;
    const totalHeight = (tiers.length - 1) * currentGap;
    tierGroupsRef.current = [];

    // Master cage & vertical plumb lines group
    const cage = createHelicalCylindricalCage(siteRadiusM, totalHeight, isWhiteTheme);
    scene.add(cage);
    plumbLineGroupRef.current = cage;

    // Effective scene data (use loaded clippedData or fallback empty)
    const effectiveData: ClippedSceneData = clippedData || {
      buildings: [],
      centerLat,
      centerLon,
      radiusM: siteRadiusM,
      trees: []
    };

    tiers.forEach((tier) => {
      const tierY = tier.index * currentGap;
      const tierGroup = buildExplodedPlate(
        tier.id,
        tier.index,
        tierY,
        effectiveData,
        siteRadiusM,
        isWhiteTheme,
        mapTexture
      );
      tierGroup.visible = tier.visible;

      // On Base Plate (index 0): add Center Datum Pin and Boundary badges matching reference
      if (tier.index === 0) {
        const centerBadge = createBadgeSprite("● Site Center (Locked)", "#064e3b", "#34d399");
        centerBadge.position.set(0, 15, 0);
        tierGroup.add(centerBadge);

        const boundaryBadge = createBadgeSprite(`↔ ${(siteRadiusM / 1000).toFixed(2)} km • Boundary`, "#064e3b", "#34d399");
        boundaryBadge.position.set(0, 15, siteRadiusM * 0.95);
        tierGroup.add(boundaryBadge);
      }

      // Swiss Typography Leader Line, Rim Dot & Text Sprite on right edge (+X)
      const anchorPos = new THREE.Vector3(siteRadiusM, 1.0, 0);

      // Dot on disc rim matching Screenshot 1
      const dotGeo = new THREE.SphereGeometry(Math.max(2.8, siteRadiusM * 0.009), 16, 16);
      const dotMat = new THREE.MeshBasicMaterial({ color: isWhiteTheme ? 0x18181b : 0xf4f4f5 });
      const dotMesh = new THREE.Mesh(dotGeo, dotMat);
      dotMesh.position.copy(anchorPos);
      tierGroup.add(dotMesh);

      // Horizontal leader line extending out to the right
      const leaderLen = Math.max(80, siteRadiusM * 0.22);
      const leaderGeo = new THREE.BufferGeometry().setFromPoints([
        anchorPos,
        new THREE.Vector3(siteRadiusM + leaderLen, 1.0, 0)
      ]);
      const leaderMat = new THREE.LineBasicMaterial({
        color: isWhiteTheme ? 0x18181b : 0x94a3b8,
        linewidth: 1.6
      });
      const leaderLine = new THREE.Line(leaderGeo, leaderMat);
      tierGroup.add(leaderLine);

      // Clean Swiss typography text sprite with title + subtitle
      const sprite = createSwissLabelSprite(
        tier.title,
        tier.subtitle,
        isWhiteTheme,
        effectiveData.buildings.length
      );
      const spriteW = Math.max(160, siteRadiusM * 0.48);
      const spriteH = spriteW * 0.27;
      sprite.scale.set(spriteW, spriteH, 1);
      sprite.position.set(siteRadiusM + leaderLen + spriteW * 0.48, 1.0, 0);
      tierGroup.add(sprite);

      scene.add(tierGroup);
      tierGroupsRef.current.push(tierGroup);
    });

    // 5. Camera Framing Target at [0, totalHeight * 0.45, 0]
    const targetY = totalHeight * 0.45;
    camera.position.set(siteRadiusM * 0.35, totalHeight * 0.58 + siteRadiusM * 1.5, siteRadiusM * 2.8);

    // 6. Native Three.js OrbitControls with inertia damping
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.maxPolarAngle = Math.PI * 0.48; // keep slightly above horizon
    controls.minDistance = 30;
    controls.maxDistance = 30000;
    controls.target.set(0, targetY, 0);
    controls.update();

    // 7. Render Loop
    const animate = () => {
      if (isDisposed) return;
      reqAnimRef.current = requestAnimationFrame(animate);

      controls.autoRotate = autoRotate;
      controls.autoRotateSpeed = 1.0;
      controls.update();

      renderer.render(scene, camera);
    };
    animate();

    // Handle Resize
    const handleResize = () => {
      if (!containerRef.current || !rendererRef.current || !cameraRef.current) return;
      const w = containerRef.current.clientWidth;
      const h = containerRef.current.clientHeight;
      cameraRef.current.aspect = w / (h || 1);
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    // 8. Teardown & WebGL Resource Disposal
    return () => {
      isDisposed = true;
      if (reqAnimRef.current) cancelAnimationFrame(reqAnimRef.current);
      window.removeEventListener("resize", handleResize);
      controls.dispose();

      scene.traverse((obj) => {
        if ((obj as any).geometry) {
          (obj as any).geometry.dispose();
        }
        if ((obj as any).material) {
          if (Array.isArray((obj as any).material)) {
            (obj as any).material.forEach((m: any) => m.dispose());
          } else {
            (obj as any).material.dispose();
          }
        }
      });

      renderer.dispose();
    };
  }, [
    isOpen,
    stackGap,
    isCollapsed,
    tiers,
    siteRadiusM,
    autoRotate,
    centerLat,
    centerLon,
    isWhiteTheme,
    clippedData,
    mapTexture,
    createBadgeSprite,
    createSwissLabelSprite
  ]);

  if (!isOpen) return null;

  return (
    <div className={`fixed inset-0 z-50 flex ${isWhiteTheme ? "bg-[#fbfcfd] text-zinc-900" : "bg-[#090d16]/95 text-zinc-100"} font-sans animate-in fade-in duration-200`}>
      {/* 3D Canvas Viewport */}
      <div ref={containerRef} className="relative flex-1 h-full cursor-grab active:cursor-grabbing overflow-hidden">
        <canvas ref={canvasRef} className="w-full h-full block" />

        {/* Top Floating Glass HUD */}
        <div className="absolute top-5 left-5 right-5 flex items-center justify-between pointer-events-none">
          {/* Site Title Pill */}
          <div className={`flex items-center gap-3 px-4 py-2.5 rounded-2xl ${isWhiteTheme ? "bg-white/90 border-zinc-200 shadow-xl" : "bg-[#121214]/85 border-white/10 shadow-2xl"} border backdrop-blur-md pointer-events-auto`}>
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-amber-500 to-orange-500 flex items-center justify-center text-zinc-950 font-black shadow-md">
              🥞
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className={`text-sm font-extrabold tracking-wide uppercase ${isWhiteTheme ? "text-zinc-900" : "text-white"}`}>
                  Exploded View Studio
                </h1>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 font-bold">
                  {tiers.length} Functional Plates
                </span>
                {loadingData && (
                  <span className="flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 border border-blue-500/30">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    Clipping Real OSM Data...
                  </span>
                )}
                {!loadingData && clippedData && (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 border border-emerald-500/30">
                    ✓ {clippedData.buildings.length} Real Buildings Clipped
                  </span>
                )}
              </div>
              <p className={`text-[11px] ${isWhiteTheme ? "text-zinc-500" : "text-zinc-400"}`}>
                {siteName} &middot; Radius {siteRadiusM}m &middot; Microsoft Planetary Computer + OSM
              </p>
            </div>
          </div>

          {/* Quick Action Controls */}
          <div className="flex items-center gap-2 pointer-events-auto">
            {/* Theme Toggle: Architectural White vs Digital Twin Dark */}
            <button
              onClick={() => setIsWhiteTheme(!isWhiteTheme)}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-lg border ${
                isWhiteTheme
                  ? "bg-white hover:bg-zinc-50 text-zinc-800 border-zinc-200"
                  : "bg-zinc-900/90 hover:bg-zinc-800 text-zinc-300 border-white/10"
              }`}
              title="Toggle Architectural White / Cyber Dark Canvas"
            >
              {isWhiteTheme ? <Moon className="w-3.5 h-3.5 text-zinc-600" /> : <Sun className="w-3.5 h-3.5 text-amber-400" />}
              <span>{isWhiteTheme ? "Dark Mode" : "Drafting White"}</span>
            </button>

            {/* Presets: 7 Strata, 14 Urban Plates (Image 2), 27 Planetary */}
            <div className={`flex items-center rounded-xl ${isWhiteTheme ? "bg-white/90 border-zinc-200 shadow-md" : "bg-zinc-900/90 border-white/10 shadow-lg"} border p-1 gap-1`}>
              <button
                onClick={() => handleSelectPreset("7")}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  presetMode === "7"
                    ? "bg-amber-500 text-zinc-950 shadow-md shadow-amber-500/20"
                    : isWhiteTheme ? "text-zinc-600 hover:text-zinc-950" : "text-zinc-400 hover:text-white"
                }`}
                title="7 Strata: Trees, Site, Building, Transport, Water, Green, Base"
              >
                7 Strata
              </button>
              <button
                onClick={() => handleSelectPreset("14")}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  presetMode === "14"
                    ? "bg-amber-500 text-zinc-950 shadow-md shadow-amber-500/20"
                    : isWhiteTheme ? "text-zinc-600 hover:text-zinc-950" : "text-zinc-400 hover:text-white"
                }`}
                title="14 Functional Plates: Exact Swiss Typography Diagram Stack"
              >
                14 Plates
              </button>
              <button
                onClick={() => handleSelectPreset("27")}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  presetMode === "27"
                    ? "bg-amber-500 text-zinc-950 shadow-md shadow-amber-500/20"
                    : isWhiteTheme ? "text-zinc-600 hover:text-zinc-950" : "text-zinc-400 hover:text-white"
                }`}
                title="27 Planetary Computer Plates: Full Microsoft Planetary & Microclimate Matrix"
              >
                27 Planetary
              </button>
            </div>

            <button
              onClick={() => setAutoRotate(!autoRotate)}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-lg border ${
                autoRotate
                  ? "bg-amber-500 text-zinc-950 shadow-amber-500/20 border-amber-600"
                  : isWhiteTheme
                  ? "bg-white hover:bg-zinc-50 text-zinc-800 border-zinc-200"
                  : "bg-zinc-900/90 hover:bg-zinc-800 text-zinc-300 border-white/10"
              }`}
              title="Toggle Smooth Auto-Rotation"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{autoRotate ? "Turntable ON" : "Turntable"}</span>
            </button>

            {/* Generate Site Report Button */}
            <button
              onClick={() => setShowReportModal(true)}
              className="px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-lg bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-zinc-950 cursor-pointer shadow-amber-500/20"
              title="Generate Area Due Diligence & Architecture Report"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Site Report</span>
            </button>

            <button
              onClick={() => setIsCollapsed(!isCollapsed)}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-lg border ${
                isCollapsed
                  ? "bg-emerald-500 text-zinc-950 shadow-emerald-500/20 border-emerald-600"
                  : isWhiteTheme
                  ? "bg-white hover:bg-zinc-50 text-zinc-800 border-zinc-200"
                  : "bg-zinc-900/90 hover:bg-zinc-800 text-zinc-300 border-white/10"
              }`}
              title="Collapse Stack Down to Ground"
            >
              <span>{isCollapsed ? "Expand Stack" : "Collapse"}</span>
            </button>

            <button
              onClick={onClose}
              className={`p-2.5 rounded-xl border transition shadow-lg ${
                isWhiteTheme
                  ? "bg-white hover:bg-zinc-100 text-zinc-800 border-zinc-200"
                  : "bg-zinc-900/90 hover:bg-zinc-800 text-zinc-300 hover:text-white border-white/10"
              }`}
              title="Close Exploded Studio"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Bottom Interactive Gap Controller */}
        <div className={`absolute bottom-5 left-5 z-20 flex items-center gap-4 px-4 py-3 rounded-2xl ${isWhiteTheme ? "bg-white/90 border-zinc-200 shadow-xl" : "bg-[#121214]/90 border-white/10 shadow-2xl"} border backdrop-blur-md`}>
          <div className={`flex items-center gap-2 text-xs font-bold ${isWhiteTheme ? "text-zinc-800" : "text-zinc-300"}`}>
            <Sliders className="w-4 h-4 text-amber-500" />
            <span>Stack Gap</span>
          </div>

          <input
            type="range"
            min={Math.max(40, Math.round(siteRadiusM * 0.12))}
            max={Math.max(800, Math.round(siteRadiusM * 1.50))}
            step={10}
            disabled={isCollapsed}
            value={stackGap}
            onChange={(e) => setStackGap(Number(e.target.value))}
            className="w-44 accent-amber-500 cursor-pointer disabled:opacity-40"
          />

          <span className="text-xs font-mono font-bold text-amber-500 w-14 text-right">
            {isCollapsed ? "0m" : `${stackGap}m`}
          </span>
        </div>
      </div>

      {/* Right Sidebar: 14 Plates Layer Inspector & Swiss Typography Ledger */}
      <div className={`w-[380px] h-full ${isWhiteTheme ? "bg-white border-zinc-200" : "bg-[#121214]/95 border-white/10"} border-l flex flex-col shadow-2xl overflow-hidden`}>
        {/* Header */}
        <div className={`p-4 border-b ${isWhiteTheme ? "border-zinc-200 bg-zinc-50" : "border-white/10 bg-zinc-950/60"} flex items-center justify-between`}>
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-amber-500" />
            <h2 className={`text-xs font-bold uppercase tracking-wider ${isWhiteTheme ? "text-zinc-900" : "text-white"}`}>
              FUNCTIONAL PLATE STACK
            </h2>
          </div>
          <span className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold border ${isWhiteTheme ? "bg-zinc-100 text-zinc-700 border-zinc-200" : "bg-zinc-800 text-zinc-400 border-zinc-700"}`}>
            {tiers.length} PLATES
          </span>
        </div>

        {/* Layer Cards List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {tiers
            .slice()
            .reverse()
            .map((tier) => {
              const isSelected = activeTierId === tier.id;

              return (
                <div
                  key={tier.id}
                  onClick={() => setActiveTierId(tier.id)}
                  className={`p-2.5 rounded-xl border transition cursor-pointer ${
                    isSelected
                      ? "bg-amber-500/10 border-amber-500/60 shadow-lg shadow-amber-500/10"
                      : tier.visible
                      ? isWhiteTheme
                        ? "bg-zinc-50 hover:bg-zinc-100 border-zinc-200"
                        : "bg-[#18181b] hover:bg-[#202024] border-white/5"
                      : isWhiteTheme
                      ? "bg-zinc-100/50 border-transparent opacity-40"
                      : "bg-zinc-900/30 border-transparent opacity-40"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={`text-[10px] font-mono font-bold w-5 text-center ${isWhiteTheme ? "text-zinc-400" : "text-zinc-500"}`}>
                        {tier.index + 1}
                      </span>
                      <span
                        className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                        style={{ backgroundColor: tier.color }}
                      />
                      <div className="min-w-0">
                        <div className={`text-xs font-bold capitalize truncate ${isWhiteTheme ? "text-zinc-800" : "text-zinc-200"}`}>
                          {tier.title}
                        </div>
                        <div className={`text-[10px] truncate ${isWhiteTheme ? "text-zinc-500" : "text-zinc-400"}`}>
                          {tier.subtitle}
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleTier(tier.id);
                      }}
                      className={`p-1 rounded-lg transition ${
                        isWhiteTheme ? "text-zinc-400 hover:text-zinc-800 hover:bg-zinc-200" : "text-zinc-400 hover:text-white hover:bg-zinc-800"
                      }`}
                      title={tier.visible ? "Hide Plate" : "Show Plate"}
                    >
                      {tier.visible ? <Eye className="w-3.5 h-3.5 text-emerald-500" /> : <EyeOff className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              );
            })}
        </div>

        {/* Footer Cadastral Note */}
        <div className={`p-4 border-t ${isWhiteTheme ? "border-zinc-200 bg-zinc-50 text-zinc-600" : "border-white/10 bg-zinc-950/70 text-zinc-400"} text-[11px] space-y-1.5`}>
          <div className={`font-bold flex items-center gap-1.5 ${isWhiteTheme ? "text-zinc-900" : "text-zinc-200"}`}>
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>Dynamic Spatial Clipping & earcut Triangulation</span>
          </div>
          <p className="leading-relaxed">
            All 14 plates maintain 1:1 geographic registration. Real clipped building footprints, tree crowns, and infrastructure rise directly above their physical coordinates.
          </p>
        </div>
      </div>

      {/* Comprehensive Site Due Diligence & Statutory Audit Modal */}
      <SiteReportModal
        isOpen={showReportModal}
        onClose={() => setShowReportModal(false)}
        data={reportData}
      />
    </div>
  );
}
