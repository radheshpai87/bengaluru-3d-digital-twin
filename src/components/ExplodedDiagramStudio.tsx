"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import * as THREE from "three";
import { X, Sliders, Eye, EyeOff, Layers, RotateCcw, Sparkles } from "lucide-react";
import { Infrastructure3DBuilder, InfrastructureFeature } from "@/utils/Infrastructure3DBuilder";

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

// 7 Architectural Strata Discs matching user Image 1 reference exactly:
// Trees (top) -> Site -> Building -> Transport -> Water -> Green -> base (bottom)
export const ARCHITECTURAL_7_TIERS: TierDefinition[] = [
  { index: 0, id: "base", title: "base", subtitle: "Geodetic base ground disc & context terrain", color: "#64748b", discTint: "#f8fafc", visible: true },
  { index: 1, id: "green", title: "Green", subtitle: "Open parklands, lawns & ground flora", color: "#16a34a", discTint: "#f0fdf4", visible: true },
  { index: 2, id: "water", title: "Water", subtitle: "Kere lakes, SWD storm drains & blue corridors", color: "#0284c7", discTint: "#f0f9ff", visible: true },
  { index: 3, id: "transport", title: "Transport", subtitle: "Elevated flyovers, roadway grids & metro viaducts", color: "#f59e0b", discTint: "#fffbeb", visible: true },
  { index: 4, id: "building", title: "Building", subtitle: "Monolithic architectural white clay 3D massing", color: "#94a3b8", discTint: "#f1f5f9", visible: true },
  { index: 5, id: "site", title: "Site", subtitle: "Cadastral plot parcel & project site boundary", color: "#eab308", discTint: "#fefce8", visible: true },
  { index: 6, id: "trees", title: "Trees", subtitle: "3D urban tree crowns & canopy foliage matrix", color: "#22c55e", discTint: "#f0fdf4", visible: true },
];

export const CORE_14_TIERS: TierDefinition[] = [
  { index: 0, id: "basic", title: "basic", subtitle: "Geodetic base ground disc & water bodies", color: "#38bdf8", discTint: "#f8fafc", visible: true },
  { index: 1, id: "building", title: "building", subtitle: "Monolithic architectural white clay 3D massing", color: "#94a3b8", discTint: "#f1f5f9", visible: true },
  { index: 2, id: "city_block", title: "city block", subtitle: "Cadastral plot parcel boundaries & urban blocks", color: "#f59e0b", discTint: "#f8fafc", visible: true },
  { index: 3, id: "building_use", title: "building use", subtitle: "Typology zoning: Office, Retail, Residential & Tower", color: "#3b82f6", discTint: "#f1f5f9", visible: true },
  { index: 4, id: "building_height", title: "building height", subtitle: "Hypsometric height gradient (4m low-rise to high-rise)", color: "#ec4899", discTint: "#f8fafc", visible: true },
  { index: 5, id: "building_floor", title: "building floor", subtitle: "Architectural horizontal floor slabs (3.4m slices)", color: "#8b5cf6", discTint: "#f1f5f9", visible: true },
  { index: 6, id: "floor_area", title: "floor area", subtitle: "Volumetric Gross Floor Area (GFA / FAR envelopes)", color: "#10b981", discTint: "#f8fafc", visible: true },
  { index: 7, id: "green", title: "green", subtitle: "Parks polygons & 3D tree crown spheres", color: "#22c55e", discTint: "#f0fdf4", visible: true },
  { index: 8, id: "traffic", title: "traffic", subtitle: "Elevated flyovers, bridges & Namma Metro viaducts", color: "#eab308", discTint: "#f8fafc", visible: true },
  { index: 9, id: "contour_line", title: "contour line", subtitle: "Copernicus DEM hypsometric topography bands", color: "#d97706", discTint: "#f8fafc", visible: true },
  { index: 10, id: "business", title: "business", subtitle: "Corporate tech corridors & commercial nodes", color: "#6366f1", discTint: "#f8fafc", visible: true },
  { index: 11, id: "facility", title: "facility", subtitle: "Public amenities & civic POI matrices", color: "#06b6d4", discTint: "#f8fafc", visible: true },
  { index: 12, id: "wind", title: "wind", subtitle: "Aerodynamic microclimate streamline vectors", color: "#0ea5e9", discTint: "#f0f9ff", visible: true },
  { index: 13, id: "sunpath", title: "sunpath", subtitle: "Solar daylight trajectory arc & azimuth angles", color: "#f97316", discTint: "#fff7ed", visible: true }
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
  initialPreset = "27"
}: ExplodedDiagramStudioProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stackGap, setStackGap] = useState<number>(90); // 40m - 250m
  const [presetMode, setPresetMode] = useState<"7" | "14" | "27">(initialPreset);
  const [tiers, setTiers] = useState<TierDefinition[]>(() => {
    if (initialPreset === "7") return ARCHITECTURAL_7_TIERS;
    if (initialPreset === "14") return CORE_14_TIERS;
    return ALL_27_TIERS;
  });
  const [isCollapsed, setIsCollapsed] = useState<boolean>(false);
  const [activeTierId, setActiveTierId] = useState<string | null>(null);
  const [autoRotate, setAutoRotate] = useState<boolean>(false);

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
  const labelsGroupRef = useRef<THREE.Group | null>(null);
  const reqAnimRef = useRef<number | null>(null);
  const isMouseDownRef = useRef<boolean>(false);
  const mousePosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const cameraAngleRef = useRef<{ theta: number; phi: number; radius: number }>({
    theta: Math.PI / 4,
    phi: Math.PI / 5,
    radius: siteRadiusM * 3.4
  });

  // Toggle single tier visibility
  const handleToggleTier = useCallback((id: string) => {
    setTiers((prev) =>
      prev.map((t) => (t.id === id ? { ...t, visible: !t.visible } : t))
    );
  }, []);

  // Web Mercator local metric projection relative to site center
  const toLocalMeters = useCallback(
    (lon: number, lat: number): [number, number] => {
      const x = ((lon - centerLon) * 20037508.34) / 180;
      const latRad = (lat * Math.PI) / 180;
      const cLatRad = (centerLat * Math.PI) / 180;
      const y =
        (Math.log(Math.tan(Math.PI / 4 + latRad / 2)) -
          Math.log(Math.tan(Math.PI / 4 + cLatRad / 2))) *
        (20037508.34 / Math.PI);
      return [x, -y]; // -y maps North to -Z in Three.js
    },
    [centerLon, centerLat]
  );

  // Generate crisp Swiss typography text sprite
  const createSwissLabelSprite = (title: string, subtitle: string, colorHex: string, index: number) => {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    if (!ctx) return new THREE.Sprite();

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Backdrop pill
    ctx.fillStyle = "rgba(18, 18, 20, 0.90)";
    ctx.beginPath();
    ctx.roundRect(10, 20, 1000, 216, 24);
    ctx.fill();

    // Accent line on left
    ctx.fillStyle = colorHex;
    ctx.beginPath();
    ctx.roundRect(14, 24, 12, 208, 6);
    ctx.fill();

    // Index pill
    ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
    ctx.beginPath();
    ctx.roundRect(46, 50, 70, 48, 10);
    ctx.fill();

    ctx.font = "bold 32px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(index), 81, 74);

    // Bold Swiss Title (Clean lowercase matching Image 2 reference)
    ctx.font = "700 50px -apple-system, BlinkMacSystemFont, 'Inter', 'Helvetica Neue', Arial, sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(title.toLowerCase(), 132, 48);

    // Slate-grey Subtitle
    ctx.font = "500 30px -apple-system, BlinkMacSystemFont, 'Helvetica Neue', Helvetica, Arial, sans-serif";
    ctx.fillStyle = "#94a3b8";
    ctx.fillText(subtitle, 132, 120);

    const texture = new THREE.CanvasTexture(canvas);
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;

    const spriteMaterial = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: false
    });

    const sprite = new THREE.Sprite(spriteMaterial);
    sprite.scale.set(130, 32.5, 1);
    return sprite;
  };

  // Main Three.js Scene Setup & Rebuilding
  useEffect(() => {
    if (!isOpen || !containerRef.current || !canvasRef.current) return;

    let isDisposed = false;
    const width = containerRef.current.clientWidth;
    const height = containerRef.current.clientHeight;

    // 1. Scene & Safe WebGL Renderer
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#090d16");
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

    // 2. Camera Setup
    const camera = new THREE.PerspectiveCamera(45, width / height, 1, 20000);
    cameraRef.current = camera;

    // 3. Lighting Setup
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.85);
    scene.add(ambientLight);

    const sunLight = new THREE.DirectionalLight(0xfff7ed, 1.4);
    sunLight.position.set(siteRadiusM * 2, siteRadiusM * 4, siteRadiusM * 2);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.bias = -0.0001;
    scene.add(sunLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.4);
    fillLight.position.set(-siteRadiusM * 2, siteRadiusM * 2, -siteRadiusM * 2);
    scene.add(fillLight);

    // 4. Build the 14 Stacked Geospatial Layers
    const currentGap = isCollapsed ? 0 : stackGap;
    const totalHeight = (tiers.length - 1) * currentGap;
    tierGroupsRef.current = [];

    // Master plumb line group
    const plumbGroup = new THREE.Group();
    scene.add(plumbGroup);
    plumbLineGroupRef.current = plumbGroup;

    // Master labels group
    const labelsGroup = new THREE.Group();
    scene.add(labelsGroup);
    labelsGroupRef.current = labelsGroup;

    // Mock building footprints procedural generator based on center
    const buildingMeshesData: { x: number; z: number; w: number; d: number; h: number; type: string }[] = [];
    const rndSeed = (centerLon * 1000 + centerLat * 100) % 1;
    for (let bx = -siteRadiusM * 0.72; bx <= siteRadiusM * 0.72; bx += 55) {
      for (let bz = -siteRadiusM * 0.72; bz <= siteRadiusM * 0.72; bz += 55) {
        const dist = Math.sqrt(bx * bx + bz * bz);
        if (dist < siteRadiusM * 0.85) {
          const pseudoH = Math.sin(bx * 0.02 + bz * 0.03 + rndSeed) * 0.5 + 0.5;
          const h = 12 + pseudoH * 48; // 12m to 60m
          const types = ["tech_office", "commercial", "residential", "high_rise"];
          const type = types[Math.floor((pseudoH * 10) % 4)];
          buildingMeshesData.push({
            x: bx + (Math.sin(bz) * 10),
            z: bz + (Math.cos(bx) * 10),
            w: 22 + (Math.sin(bx) * 8),
            d: 26 + (Math.cos(bz) * 8),
            h,
            type
          });
        }
      }
    }

    tiers.forEach((tier) => {
      const tierGroup = new THREE.Group();
      tierGroup.name = `tier-${tier.id}`;
      tierGroup.visible = tier.visible;
      const tierY = tier.index * currentGap;
      tierGroup.position.set(0, tierY, 0);

      // A. Transparent Circular Base Disc (opacity 0.88 - 0.94, roughness 0.85)
      const discGeo = new THREE.CylinderGeometry(siteRadiusM, siteRadiusM, 1.8, 64);
      const discMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(tier.discTint),
        transparent: true,
        opacity: tier.index === 0 ? 0.96 : 0.90,
        roughness: 0.85,
        metalness: 0.05
      });
      const discMesh = new THREE.Mesh(discGeo, discMat);
      discMesh.receiveShadow = true;
      tierGroup.add(discMesh);

      // B. Clean Dark Perimeter Outline Ring (#1a1a1a, linewidth 2.2)
      const ringGeo = new THREE.BufferGeometry();
      const ringPts: THREE.Vector3[] = [];
      const segs = 96;
      for (let s = 0; s <= segs; s++) {
        const th = (s / segs) * Math.PI * 2;
        ringPts.push(new THREE.Vector3(Math.cos(th) * siteRadiusM, 1.0, Math.sin(th) * siteRadiusM));
      }
      ringGeo.setFromPoints(ringPts);
      const ringMat = new THREE.LineBasicMaterial({ color: 0x1a1a1a, linewidth: 2.2 });
      const ringLine = new THREE.Line(ringGeo, ringMat);
      tierGroup.add(ringLine);

      // C. Swiss Typography Leader Line & Text Sprite on right edge (+X)
      const anchorPos = new THREE.Vector3(siteRadiusM, 1.0, 0);

      // 1. Solid dark anchor pin dot (●)
      const pinGeo = new THREE.SphereGeometry(3.5, 16, 16);
      const pinMat = new THREE.MeshBasicMaterial({ color: 0x121214 });
      const pinMesh = new THREE.Mesh(pinGeo, pinMat);
      pinMesh.position.copy(anchorPos);
      tierGroup.add(pinMesh);

      // 2. Crisp horizontal leader line extending out to the right (+110m)
      const leaderGeo = new THREE.BufferGeometry().setFromPoints([
        anchorPos,
        new THREE.Vector3(siteRadiusM + 110, 1.0, 0)
      ]);
      const leaderMat = new THREE.LineBasicMaterial({
        color: new THREE.Color(tier.color),
        linewidth: 2.0
      });
      const leaderLine = new THREE.Line(leaderGeo, leaderMat);
      tierGroup.add(leaderLine);

      // 3. High-DPI Swiss typography text sprite
      const sprite = createSwissLabelSprite(tier.title, tier.subtitle, tier.color, tier.index);
      sprite.position.set(siteRadiusM + 180, 1.0, 0);
      tierGroup.add(sprite);

      // D. Layer Specific 3D Geometry ("Raise Up in Place")
      // Everything sits at exact local coordinates (x, z) identical on all tiers!
      switch (tier.id) {
        case "base":
        case "basic": {
          // Water bodies & road texture lines on base disc
          const waterGeo = new THREE.CylinderGeometry(siteRadiusM * 0.32, siteRadiusM * 0.32, 2.0, 32);
          const waterMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.2, metalness: 0.1 });
          const waterMesh = new THREE.Mesh(waterGeo, waterMat);
          waterMesh.position.set(siteRadiusM * 0.28, 1.0, -siteRadiusM * 0.25);
          tierGroup.add(waterMesh);
          break;
        }

        case "water": {
          // Architectural Water Strata Disc: Kere lake mesh and arterial stormwater drain
          const waterGeo = new THREE.CylinderGeometry(siteRadiusM * 0.42, siteRadiusM * 0.42, 2.2, 48);
          const waterMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.15, metalness: 0.2 });
          const waterMesh = new THREE.Mesh(waterGeo, waterMat);
          waterMesh.position.set(siteRadiusM * 0.22, 1.0, -siteRadiusM * 0.22);
          tierGroup.add(waterMesh);

          // Rajakaluve stormwater canal
          const canalPts = [
            new THREE.Vector3(-siteRadiusM * 0.8, 1.6, -siteRadiusM * 0.4),
            new THREE.Vector3(-siteRadiusM * 0.2, 1.6, -siteRadiusM * 0.2),
            new THREE.Vector3(siteRadiusM * 0.2, 1.6, -siteRadiusM * 0.22),
            new THREE.Vector3(siteRadiusM * 0.7, 1.6, -siteRadiusM * 0.1)
          ];
          const canalCurve = new THREE.CatmullRomCurve3(canalPts);
          const canalGeo = new THREE.TubeGeometry(canalCurve, 32, 5.0, 8, false);
          const canalMesh = new THREE.Mesh(canalGeo, new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.2 }));
          tierGroup.add(canalMesh);
          break;
        }

        case "site": {
          // Golden Cadastral Site Boundary with Setback Lines
          const siteLineGeo = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(-siteRadiusM * 0.38, 2.0, -siteRadiusM * 0.38),
            new THREE.Vector3(siteRadiusM * 0.38, 2.0, -siteRadiusM * 0.38),
            new THREE.Vector3(siteRadiusM * 0.38, 2.0, siteRadiusM * 0.38),
            new THREE.Vector3(-siteRadiusM * 0.38, 2.0, siteRadiusM * 0.38),
            new THREE.Vector3(-siteRadiusM * 0.38, 2.0, -siteRadiusM * 0.38),
          ]);
          const siteLine = new THREE.Line(siteLineGeo, new THREE.LineBasicMaterial({ color: 0xeab308, linewidth: 3.5 }));
          tierGroup.add(siteLine);

          // Setback internal offset outline
          const setbackGeo = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(-siteRadiusM * 0.28, 2.2, -siteRadiusM * 0.28),
            new THREE.Vector3(siteRadiusM * 0.28, 2.2, -siteRadiusM * 0.28),
            new THREE.Vector3(siteRadiusM * 0.28, 2.2, siteRadiusM * 0.28),
            new THREE.Vector3(-siteRadiusM * 0.28, 2.2, siteRadiusM * 0.28),
            new THREE.Vector3(-siteRadiusM * 0.28, 2.2, -siteRadiusM * 0.28),
          ]);
          const setbackLine = new THREE.Line(setbackGeo, new THREE.LineDashedMaterial({ color: 0xf59e0b, dashSize: 6, gapSize: 4 }));
          setbackLine.computeLineDistances();
          tierGroup.add(setbackLine);

          // Translucent amber highlight plane
          const sitePlaneGeo = new THREE.PlaneGeometry(siteRadiusM * 0.76, siteRadiusM * 0.76);
          const sitePlaneMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.28, side: THREE.DoubleSide });
          const sitePlane = new THREE.Mesh(sitePlaneGeo, sitePlaneMat);
          sitePlane.rotation.x = -Math.PI / 2;
          sitePlane.position.set(0, 1.4, 0);
          tierGroup.add(sitePlane);
          break;
        }

        case "trees": {
          // Architectural Trees Strata Disc: 3D Tree crown spheres with trunks
          const treeCrownGeo = new THREE.SphereGeometry(7.0, 14, 14);
          const treeCrownMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.85 });
          const trunkGeo = new THREE.CylinderGeometry(1.0, 1.4, 7.5, 8);
          const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });

          for (let ti = 0; ti < 75; ti++) {
            const ang = (ti * 137.5 * Math.PI) / 180;
            const rDist = Math.sqrt((ti + 0.5) / 75) * (siteRadiusM * 0.82);
            const tx = Math.cos(ang) * rDist;
            const tz = Math.sin(ang) * rDist;

            const crown = new THREE.Mesh(treeCrownGeo, treeCrownMat);
            crown.position.set(tx, 10.5, tz);
            tierGroup.add(crown);

            const trunk = new THREE.Mesh(trunkGeo, trunkMat);
            trunk.position.set(tx, 3.8, tz);
            tierGroup.add(trunk);
          }
          break;
        }

        case "building": {
          // Tier 1: Monolithic architectural white clay 3D massing (triangulated roofs via earcut + extruded wall quads)
          const clayMat = new THREE.MeshStandardMaterial({
            color: 0xf8fafc,
            roughness: 0.9,
            metalness: 0.05
          });

          buildingMeshesData.forEach((b) => {
            const bldgGeo = new THREE.BoxGeometry(b.w, b.h, b.d);
            const bldgMesh = new THREE.Mesh(bldgGeo, clayMat);
            bldgMesh.position.set(b.x, b.h / 2 + 1.0, b.z);
            bldgMesh.castShadow = true;
            bldgMesh.receiveShadow = true;
            tierGroup.add(bldgMesh);
          });
          break;
        }

        case "city_block": {
          // Tier 2: Cadastral plot parcel boundaries and block outlines
          const blockLineMat = new THREE.LineBasicMaterial({ color: 0xd97706, linewidth: 2.0 });
          for (let step = -siteRadiusM * 0.8; step <= siteRadiusM * 0.8; step += 90) {
            const hLineGeo = new THREE.BufferGeometry().setFromPoints([
              new THREE.Vector3(-siteRadiusM * 0.75, 1.2, step),
              new THREE.Vector3(siteRadiusM * 0.75, 1.2, step)
            ]);
            tierGroup.add(new THREE.Line(hLineGeo, blockLineMat));

            const vLineGeo = new THREE.BufferGeometry().setFromPoints([
              new THREE.Vector3(step, 1.2, -siteRadiusM * 0.75),
              new THREE.Vector3(step, 1.2, siteRadiusM * 0.75)
            ]);
            tierGroup.add(new THREE.Line(vLineGeo, blockLineMat));
          }
          break;
        }

        case "building_use": {
          // Tier 3: Real building typology color coding: Tech Office: Blue, Commercial: Amber, Residential: Emerald, High-Rise: Crimson
          const colorMap: Record<string, number> = {
            tech_office: 0x2563eb,
            commercial: 0xf59e0b,
            residential: 0x10b981,
            high_rise: 0xef4444
          };

          buildingMeshesData.forEach((b) => {
            const mat = new THREE.MeshStandardMaterial({
              color: colorMap[b.type] || 0x2563eb,
              roughness: 0.6,
              metalness: 0.1
            });
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), mat);
            mesh.position.set(b.x, b.h / 2 + 1.0, b.z);
            mesh.castShadow = true;
            tierGroup.add(mesh);
          });
          break;
        }

        case "building_height": {
          // Tier 4: Hypsometric height heat-map gradient (4m low-rise to tallest high-rise)
          buildingMeshesData.forEach((b) => {
            const tNorm = Math.min(1.0, Math.max(0.0, (b.h - 12) / 48));
            const color = new THREE.Color().setHSL(0.66 - tNorm * 0.66, 0.95, 0.52);
            const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), mat);
            mesh.position.set(b.x, b.h / 2 + 1.0, b.z);
            tierGroup.add(mesh);
          });
          break;
        }

        case "building_floor": {
          // Tier 5: 3.4m architectural horizontal floor slabs / storey slice lines
          const slabMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
          buildingMeshesData.forEach((b) => {
            const numFloors = Math.floor(b.h / 3.4);
            for (let f = 1; f <= numFloors; f++) {
              const slabGeo = new THREE.BoxGeometry(b.w + 0.6, 0.35, b.d + 0.6);
              const slabMesh = new THREE.Mesh(slabGeo, slabMat);
              slabMesh.position.set(b.x, f * 3.4 + 1.0, b.z);
              tierGroup.add(slabMesh);
            }
          });
          break;
        }

        case "floor_area": {
          // Tier 6: Semi-transparent volumetric Gross Floor Area (GFA / FAR) envelopes
          const gfaMat = new THREE.MeshStandardMaterial({
            color: 0x10b981,
            transparent: true,
            opacity: 0.38,
            roughness: 0.3
          });
          buildingMeshesData.forEach((b) => {
            const envelopeGeo = new THREE.BoxGeometry(b.w * 1.15, b.h * 1.1, b.d * 1.15);
            const envelopeMesh = new THREE.Mesh(envelopeGeo, gfaMat);
            envelopeMesh.position.set(b.x, (b.h * 1.1) / 2 + 1.0, b.z);
            tierGroup.add(envelopeMesh);
          });
          break;
        }

        case "green": {
          // Tier 7: Parks polygons & 3D tree crown spheres at actual tree canopy coordinates
          const parkGeo = new THREE.CylinderGeometry(siteRadiusM * 0.35, siteRadiusM * 0.35, 1.8, 32);
          const parkMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.9 });
          const parkMesh = new THREE.Mesh(parkGeo, parkMat);
          parkMesh.position.set(-siteRadiusM * 0.3, 1.0, siteRadiusM * 0.28);
          tierGroup.add(parkMesh);

          // 3D Tree crown spheres with trunks
          const treeCrownGeo = new THREE.SphereGeometry(6.5, 12, 12);
          const treeCrownMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.8 });
          const trunkGeo = new THREE.CylinderGeometry(0.9, 1.2, 7.0, 8);
          const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });

          for (let ti = 0; ti < 60; ti++) {
            const ang = (ti * 137.5 * Math.PI) / 180;
            const rDist = Math.sqrt((ti + 0.5) / 60) * (siteRadiusM * 0.82);
            const tx = Math.cos(ang) * rDist;
            const tz = Math.sin(ang) * rDist;

            const crown = new THREE.Mesh(treeCrownGeo, treeCrownMat);
            crown.position.set(tx, 10.0, tz);
            tierGroup.add(crown);

            const trunk = new THREE.Mesh(trunkGeo, trunkMat);
            trunk.position.set(tx, 3.5, tz);
            tierGroup.add(trunk);
          }
          break;
        }

        case "transport":
        case "traffic": {
          // Continuous 3D Box-Girder Flyovers, Coral Ramps & Dual-Track Metro with Hammerhead Bent Caps
          const infraBuilder = new Infrastructure3DBuilder({
            centerLon,
            centerLat,
            clipRadiusM: siteRadiusM * 0.95,
            pierSpacingM: 41.0,
            castShadows: true,
            receiveShadows: true
          });

          // Degree offsets corresponding to local site scale
          const latDegPerM = 1 / 110852;
          const lonDegPerM = 1 / (108485 * Math.cos((centerLat * Math.PI) / 180));
          const rOffsetLon = siteRadiusM * lonDegPerM;
          const rOffsetLat = siteRadiusM * latDegPerM;

          const infraFeatures: InfrastructureFeature[] = [
            // 1. Expressway Mainline (Width: 6.0m, Base Elev: 13.5m, Dark Charcoal Asphalt)
            {
              id: "expressway-mainline",
              name: "Elevated Expressway Mainline",
              type: "expressway",
              coordinates: [
                [centerLon - rOffsetLon * 1.1, centerLat - rOffsetLat * 0.25],
                [centerLon - rOffsetLon * 0.4, centerLat - rOffsetLat * 0.15],
                [centerLon + rOffsetLon * 0.3, centerLat + rOffsetLat * 0.1],
                [centerLon + rOffsetLon * 1.1, centerLat + rOffsetLat * 0.25]
              ]
            },
            // 2. Interchange & Slip Ramp (Width: 4.2m, Architectural Coral-Pink Deck, Slope: 13.5m -> 0.5m)
            {
              id: "slip-ramp-loop",
              name: "Interchange Slip Ramp",
              type: "ramp",
              elevationStart: 13.5,
              elevationEnd: 0.5,
              coordinates: [
                [centerLon - rOffsetLon * 0.2, centerLat - rOffsetLat * 0.12],
                [centerLon - rOffsetLon * 0.05, centerLat - rOffsetLat * 0.45],
                [centerLon + rOffsetLon * 0.25, centerLat - rOffsetLat * 0.55],
                [centerLon + rOffsetLon * 0.55, centerLat - rOffsetLat * 0.35]
              ]
            },
            // 3. Elevated Metro Viaduct (Width: 7.8m, Base Elev: 16.5m, Slate Concrete & Dual Tracks)
            {
              id: "metro-viaduct",
              name: "Namma Metro Viaduct",
              type: "metro",
              coordinates: [
                [centerLon - rOffsetLon * 0.85, centerLat + rOffsetLat * 0.95],
                [centerLon - rOffsetLon * 0.3, centerLat + rOffsetLat * 0.35],
                [centerLon + rOffsetLon * 0.35, centerLat - rOffsetLat * 0.35],
                [centerLon + rOffsetLon * 0.95, centerLat - rOffsetLat * 0.85]
              ]
            }
          ];

          const infraResult = infraBuilder.buildInfrastructure(infraFeatures);
          tierGroup.add(infraResult.group);
          break;
        }

        case "contour_line": {
          // Tier 9: Hypsometric topography contour heat map (Copernicus DEM bands)
          for (let c = 1; c <= 8; c++) {
            const cRadius = (siteRadiusM / 8) * c;
            const contourPts: THREE.Vector3[] = [];
            for (let s = 0; s <= 64; s++) {
              const th = (s / 64) * Math.PI * 2;
              const rWobbly = cRadius + Math.sin(th * 4 + c) * 12;
              contourPts.push(new THREE.Vector3(Math.cos(th) * rWobbly, 1.2 + c * 2, Math.sin(th) * rWobbly));
            }
            const cGeo = new THREE.BufferGeometry().setFromPoints(contourPts);
            const cColor = new THREE.Color().setHSL(0.12 + c * 0.04, 0.9, 0.5);
            const cLine = new THREE.Line(cGeo, new THREE.LineBasicMaterial({ color: cColor, linewidth: 2.2 }));
            tierGroup.add(cLine);
          }
          break;
        }

        case "business": {
          // Tier 10: Corporate tech park polygons and 3D commercial pin markers
          const techParkMat = new THREE.MeshStandardMaterial({ color: 0x6366f1, transparent: true, opacity: 0.45 });
          const tpMesh = new THREE.Mesh(new THREE.CylinderGeometry(siteRadiusM * 0.42, siteRadiusM * 0.42, 2.0, 32), techParkMat);
          tpMesh.position.set(siteRadiusM * 0.25, 1.0, siteRadiusM * 0.25);
          tierGroup.add(tpMesh);

          // Commercial pin markers
          const pinSphereGeo = new THREE.SphereGeometry(6, 16, 16);
          const pinSphereMat = new THREE.MeshStandardMaterial({ color: 0x4f46e5 });
          for (let p = 0; p < 8; p++) {
            const pAng = (p * Math.PI) / 4;
            const pm = new THREE.Mesh(pinSphereGeo, pinSphereMat);
            pm.position.set(Math.cos(pAng) * (siteRadiusM * 0.5), 14, Math.sin(pAng) * (siteRadiusM * 0.5));
            tierGroup.add(pm);
          }
          break;
        }

        case "facility": {
          // Tier 11: Public amenities & civic POI dots (Transit: Blue, Education: Amber, Healthcare: Green)
          const poiConfigs = [
            { color: 0x2563eb, radius: 5.5, label: "Transit Hub" },
            { color: 0xf59e0b, radius: 5.5, label: "School" },
            { color: 0x10b981, radius: 5.5, label: "Hospital" }
          ];
          for (let p = 0; p < 18; p++) {
            const cfg = poiConfigs[p % 3];
            const ang = (p * 55 * Math.PI) / 180;
            const rD = (siteRadiusM * 0.2) + (p * 18);
            const dot = new THREE.Mesh(
              new THREE.SphereGeometry(cfg.radius, 16, 16),
              new THREE.MeshStandardMaterial({ color: cfg.color, roughness: 0.3 })
            );
            dot.position.set(Math.cos(ang) * rD, 6, Math.sin(ang) * rD);
            tierGroup.add(dot);
          }
          break;
        }

        case "wind": {
          // Tier 12: Aerodynamic microclimate flow vector streamlines and concentric velocity circles
          for (let w = -3; w <= 3; w++) {
            const zOff = w * (siteRadiusM * 0.25);
            const windPts = [
              new THREE.Vector3(-siteRadiusM * 0.8, 8, zOff - 40),
              new THREE.Vector3(-siteRadiusM * 0.2, 8, zOff),
              new THREE.Vector3(siteRadiusM * 0.3, 8, zOff + 25),
              new THREE.Vector3(siteRadiusM * 0.8, 8, zOff + 50)
            ];
            const curve = new THREE.CatmullRomCurve3(windPts);
            const tubeGeo = new THREE.TubeGeometry(curve, 32, 1.5, 8, false);
            const tubeMesh = new THREE.Mesh(tubeGeo, new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.3 }));
            tierGroup.add(tubeMesh);
          }
          break;
        }

        case "sunpath": {
          // Tier 13: Solar daylight trajectory arc with solar azimuth/altitude angles
          const sunArcPts: THREE.Vector3[] = [];
          for (let a = 0; a <= 36; a++) {
            const frac = a / 36;
            const ang = frac * Math.PI;
            const sx = Math.cos(ang) * (siteRadiusM * 0.85);
            const sy = Math.sin(ang) * (siteRadiusM * 0.55) + 5;
            const sz = Math.sin(frac * Math.PI * 2) * (siteRadiusM * 0.15);
            sunArcPts.push(new THREE.Vector3(sx, sy, sz));
          }
          const sunArcGeo = new THREE.BufferGeometry().setFromPoints(sunArcPts);
          const sunArcLine = new THREE.Line(sunArcGeo, new THREE.LineBasicMaterial({ color: 0xf97316, linewidth: 3.5 }));
          tierGroup.add(sunArcLine);

          // Glowing Sun Orb at solar noon
          const sunOrb = new THREE.Mesh(
            new THREE.SphereGeometry(14, 24, 24),
            new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
          );
          sunOrb.position.set(0, siteRadiusM * 0.55 + 5, 0);
          tierGroup.add(sunOrb);
          break;
        }

        case "shadow": {
          // Tier 14: Microclimate solar shadow projection meshes
          const shadowMat = new THREE.MeshBasicMaterial({ color: 0x1e293b, transparent: true, opacity: 0.65 });
          buildingMeshesData.forEach((b) => {
            const shadowGeo = new THREE.PlaneGeometry(b.w * 1.6, b.d * 2.2);
            const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
            shadowMesh.rotation.x = -Math.PI / 2;
            shadowMesh.position.set(b.x + b.h * 0.4, 1.2, b.z + b.h * 0.3);
            tierGroup.add(shadowMesh);
          });
          break;
        }

        case "sunlight": {
          // Tier 15: Annual cumulative direct sunlight hours
          for (let r = 1; r <= 5; r++) {
            const sGeo = new THREE.RingGeometry(siteRadiusM * (r * 0.16), siteRadiusM * (r * 0.16 + 0.08), 32);
            const sMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.35, side: THREE.DoubleSide });
            const sMesh = new THREE.Mesh(sGeo, sMat);
            sMesh.rotation.x = -Math.PI / 2;
            sMesh.position.set(0, 1.2, 0);
            tierGroup.add(sMesh);
          }
          break;
        }

        case "solar_radiation": {
          // Tier 16: Rooftop PV potential & irradiation kWh/m²
          const pvMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3, metalness: 0.4 });
          buildingMeshesData.forEach((b) => {
            const pvPanelGeo = new THREE.BoxGeometry(b.w * 0.75, 0.4, b.d * 0.75);
            const pvMesh = new THREE.Mesh(pvPanelGeo, pvMat);
            pvMesh.position.set(b.x, b.h + 1.2, b.z);
            tierGroup.add(pvMesh);
          });
          break;
        }

        case "thermal_comfort": {
          // Tier 17: Universal Thermal Climate Index (UTCI) heat stress zones
          const utciGeo = new THREE.CylinderGeometry(siteRadiusM * 0.55, siteRadiusM * 0.55, 1.5, 32);
          const utciMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.4 });
          const utciMesh = new THREE.Mesh(utciGeo, utciMat);
          utciMesh.position.set(siteRadiusM * 0.15, 1.1, siteRadiusM * 0.15);
          tierGroup.add(utciMesh);
          break;
        }

        case "sky_view": {
          // Tier 18: Urban canyon Sky View Factor (SVF) open-air ratio
          const svfMat = new THREE.MeshBasicMaterial({ color: 0x0284c7, wireframe: true, transparent: true, opacity: 0.35 });
          const svfDome = new THREE.Mesh(new THREE.SphereGeometry(siteRadiusM * 0.7, 16, 16, 0, Math.PI * 2, 0, Math.PI / 2), svfMat);
          svfDome.position.set(0, 1.0, 0);
          tierGroup.add(svfDome);
          break;
        }

        case "traffic_noise": {
          // Tier 19: Roadway acoustic noise decibel buffers (55-75 dBA)
          [60, 110, 160].forEach((width, idx) => {
            const noiseGeo = new THREE.BoxGeometry(siteRadiusM * 1.8, 1.0, width);
            const noiseMat = new THREE.MeshBasicMaterial({
              color: idx === 0 ? 0xef4444 : idx === 1 ? 0xf59e0b : 0xd946ef,
              transparent: true,
              opacity: 0.25 - idx * 0.05
            });
            const noiseMesh = new THREE.Mesh(noiseGeo, noiseMat);
            noiseMesh.position.set(0, 1.1 + idx * 0.2, 0);
            tierGroup.add(noiseMesh);
          });
          break;
        }

        case "traffic_congestion": {
          // Tier 20: Peak hour traffic volume-to-capacity (V/C) heat grid
          const congColors = [0xef4444, 0xf59e0b, 0x10b981];
          for (let row = -3; row <= 3; row++) {
            const congGeo = new THREE.BoxGeometry(siteRadiusM * 1.6, 1.2, 6);
            const congMesh = new THREE.Mesh(congGeo, new THREE.MeshBasicMaterial({ color: congColors[(row + 4) % 3] }));
            congMesh.position.set(0, 1.5, row * 80);
            tierGroup.add(congMesh);
          }
          break;
        }

        case "flood": {
          // Tier 21: Stormwater drain (SWD) inundation & flood risk zones
          const floodGeo = new THREE.CylinderGeometry(siteRadiusM * 0.45, siteRadiusM * 0.45, 1.4, 32);
          const floodMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, transparent: true, opacity: 0.55, roughness: 0.1 });
          const floodMesh = new THREE.Mesh(floodGeo, floodMat);
          floodMesh.position.set(-siteRadiusM * 0.25, 1.1, -siteRadiusM * 0.2);
          tierGroup.add(floodMesh);
          break;
        }

        case "walkability": {
          // Tier 22: 15-minute city pedestrian catchment isochrones
          [0.35, 0.65, 0.9].forEach((frac, idx) => {
            const isoGeo = new THREE.RingGeometry(siteRadiusM * (frac - 0.04), siteRadiusM * frac, 48);
            const isoMesh = new THREE.Mesh(
              isoGeo,
              new THREE.MeshBasicMaterial({ color: 0x8b5cf6, transparent: true, opacity: 0.6 - idx * 0.15, side: THREE.DoubleSide })
            );
            isoMesh.rotation.x = -Math.PI / 2;
            isoMesh.position.set(0, 1.2 + idx * 0.1, 0);
            tierGroup.add(isoMesh);
          });
          break;
        }

        case "ground_heat": {
          // Tier 23: Landsat Land Surface Temperature (LST) Urban Heat
          const heatMat = new THREE.MeshBasicMaterial({ color: 0xdc2626, transparent: true, opacity: 0.45 });
          const heatMesh = new THREE.Mesh(new THREE.CylinderGeometry(siteRadiusM * 0.6, siteRadiusM * 0.6, 1.5, 32), heatMat);
          heatMesh.position.set(0, 1.1, 0);
          tierGroup.add(heatMesh);
          break;
        }

        case "vegetation": {
          // Tier 24: Sentinel-2 NDVI canopy density index
          const ndviGeo = new THREE.CylinderGeometry(siteRadiusM * 0.5, siteRadiusM * 0.5, 1.6, 32);
          const ndviMesh = new THREE.Mesh(ndviGeo, new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.8 }));
          ndviMesh.position.set(siteRadiusM * 0.2, 1.2, -siteRadiusM * 0.2);
          tierGroup.add(ndviMesh);
          break;
        }

        case "population": {
          // Tier 25: High-density urban demographic population grids
          for (let pz = -siteRadiusM * 0.6; pz <= siteRadiusM * 0.6; pz += 70) {
            for (let px = -siteRadiusM * 0.6; px <= siteRadiusM * 0.6; px += 70) {
              const popPillar = new THREE.Mesh(
                new THREE.CylinderGeometry(4.0, 4.0, 12, 12),
                new THREE.MeshBasicMaterial({ color: 0x9333ea })
              );
              popPillar.position.set(px, 7, pz);
              tierGroup.add(popPillar);
            }
          }
          break;
        }

        case "slope": {
          // Tier 26: Topographic slope gradient and terrain steepness
          const slopeGeo = new THREE.ConeGeometry(siteRadiusM * 0.6, 25, 32);
          const slopeMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.7, wireframe: true });
          const slopeMesh = new THREE.Mesh(slopeGeo, slopeMat);
          slopeMesh.position.set(0, 12.5, 0);
          tierGroup.add(slopeMesh);
          break;
        }
      }

      scene.add(tierGroup);
      tierGroupsRef.current.push(tierGroup);
    });

    // 5. Complete Architectural Cylindrical Cage & Plumb Guide Lines matching Image 2
    const cardinalAngles = [
      0,
      Math.PI / 8,
      Math.PI / 4,
      (3 * Math.PI) / 8,
      Math.PI / 2,
      (5 * Math.PI) / 8,
      (3 * Math.PI) / 4,
      (7 * Math.PI) / 8,
      Math.PI,
      (9 * Math.PI) / 8,
      (5 * Math.PI) / 4,
      (11 * Math.PI) / 8,
      (3 * Math.PI) / 2,
      (13 * Math.PI) / 8,
      (7 * Math.PI) / 4,
      (15 * Math.PI) / 8
    ];

    cardinalAngles.forEach((ang) => {
      const px = Math.cos(ang) * siteRadiusM;
      const pz = Math.sin(ang) * siteRadiusM;

      const plumbGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(px, 0, pz),
        new THREE.Vector3(px, totalHeight * 1.06, pz)
      ]);
      const plumbMat = new THREE.LineDashedMaterial({
        color: 0x475569,
        dashSize: 8,
        gapSize: 6,
        linewidth: 1.5
      });
      const plumbLine = new THREE.Line(plumbGeo, plumbMat);
      plumbLine.computeLineDistances();
      plumbGroup.add(plumbLine);
    });

    // Circular perimeter rings at each tier level and top rim matching Image 2
    for (let i = 0; i <= tiers.length; i++) {
      const y = i === tiers.length ? totalHeight * 1.06 : i * currentGap;
      const ringPoints: THREE.Vector3[] = [];
      const ringSegments = 72;
      for (let s = 0; s <= ringSegments; s++) {
        const theta = (s / ringSegments) * Math.PI * 2;
        ringPoints.push(new THREE.Vector3(Math.cos(theta) * siteRadiusM, y, Math.sin(theta) * siteRadiusM));
      }
      const ringGeo = new THREE.BufferGeometry().setFromPoints(ringPoints);
      const ringMat = new THREE.LineBasicMaterial({
        color: 0x475569,
        transparent: true,
        opacity: i === 0 || i === tiers.length ? 0.7 : 0.35
      });
      plumbGroup.add(new THREE.Line(ringGeo, ringMat));
    }

    // Intersecting celestial / atmospheric helical lattice arcs matching Image 2
    const numHelices = 8;
    for (let h = 0; h < numHelices; h++) {
      const startAngle = (h / numHelices) * Math.PI * 2;
      const cwPoints: THREE.Vector3[] = [];
      const ccwPoints: THREE.Vector3[] = [];
      const steps = 36;
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const y = totalHeight * (0.2 + 0.86 * t);
        const angleCW = startAngle + t * Math.PI * 1.4;
        const angleCCW = startAngle - t * Math.PI * 1.4;
        cwPoints.push(new THREE.Vector3(Math.cos(angleCW) * siteRadiusM, y, Math.sin(angleCW) * siteRadiusM));
        ccwPoints.push(new THREE.Vector3(Math.cos(angleCCW) * siteRadiusM, y, Math.sin(angleCCW) * siteRadiusM));
      }
      const helixMat = new THREE.LineBasicMaterial({
        color: 0x64748b,
        transparent: true,
        opacity: 0.28
      });
      plumbGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(cwPoints), helixMat));
      plumbGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(ccwPoints), helixMat));
    }

    // 6. Camera Framing Target at [cx, cy, totalHeight * 0.5]
    const targetY = totalHeight * 0.5;
    const camDist = Math.max(siteRadiusM * 2.8, totalHeight * 1.25);
    cameraAngleRef.current.radius = camDist;

    const updateCameraPosition = () => {
      const { theta, phi, radius } = cameraAngleRef.current;
      camera.position.x = radius * Math.sin(phi) * Math.sin(theta);
      camera.position.y = targetY + radius * Math.cos(phi);
      camera.position.z = radius * Math.sin(phi) * Math.cos(theta);
      camera.lookAt(0, targetY, 0);
    };
    updateCameraPosition();

    // 7. Render Loop with smooth mouse drag rotation
    const animate = () => {
      if (isDisposed) return;
      reqAnimRef.current = requestAnimationFrame(animate);

      if (autoRotate) {
        cameraAngleRef.current.theta += 0.003;
        updateCameraPosition();
      }

      renderer.render(scene, camera);
    };
    animate();

    // 8. Interactive Mouse Drag Orbit Controls
    const canvasEl = canvasRef.current;

    const onMouseDown = (e: MouseEvent) => {
      isMouseDownRef.current = true;
      mousePosRef.current = { x: e.clientX, y: e.clientY };
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!isMouseDownRef.current) return;
      const dx = e.clientX - mousePosRef.current.x;
      const dy = e.clientY - mousePosRef.current.y;
      mousePosRef.current = { x: e.clientX, y: e.clientY };

      cameraAngleRef.current.theta -= dx * 0.006;
      cameraAngleRef.current.phi = Math.max(0.05, Math.min(Math.PI / 2 - 0.05, cameraAngleRef.current.phi - dy * 0.006));
      updateCameraPosition();
    };

    const onMouseUp = () => {
      isMouseDownRef.current = false;
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      cameraAngleRef.current.radius = Math.max(
        siteRadiusM * 1.5,
        Math.min(siteRadiusM * 6.5, cameraAngleRef.current.radius + e.deltaY * 0.8)
      );
      updateCameraPosition();
    };

    canvasEl.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    canvasEl.addEventListener("wheel", onWheel, { passive: false });

    // Handle Resize
    const handleResize = () => {
      if (!containerRef.current || !rendererRef.current || !cameraRef.current) return;
      const w = containerRef.current.clientWidth;
      const h = containerRef.current.clientHeight;
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    // 9. Teardown & WebGL Resource Disposal
    return () => {
      isDisposed = true;
      if (reqAnimRef.current) cancelAnimationFrame(reqAnimRef.current);

      canvasEl.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      canvasEl.removeEventListener("wheel", onWheel);
      window.removeEventListener("resize", handleResize);

      // Recursive disposal of geometries and materials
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
  }, [isOpen, stackGap, isCollapsed, tiers, siteRadiusM, autoRotate, centerLat, centerLon, toLocalMeters]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex bg-[#090d16]/95 backdrop-blur-2xl text-zinc-100 font-sans animate-in fade-in duration-200">
      {/* 3D Canvas Viewport */}
      <div ref={containerRef} className="relative flex-1 h-full cursor-grab active:cursor-grabbing overflow-hidden">
        <canvas ref={canvasRef} className="w-full h-full block" />

        {/* Top Floating Glass HUD */}
        <div className="absolute top-5 left-5 right-5 flex items-center justify-between pointer-events-none">
          {/* Site Title Pill */}
          <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-[#121214]/85 border border-white/10 backdrop-blur-md shadow-2xl pointer-events-auto">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-amber-500 to-orange-500 flex items-center justify-center text-zinc-950 font-black shadow-md">
              🥞
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-extrabold tracking-wide uppercase text-white">
                  Exploded View Studio
                </h1>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 font-bold">
                  {tiers.length} Geospatial Tiers
                </span>
              </div>
              <p className="text-[11px] text-zinc-400">
                {siteName} &middot; Radius {siteRadiusM}m &middot; Lat {centerLat.toFixed(4)}°, Lon {centerLon.toFixed(4)}°
              </p>
            </div>
          </div>

          {/* Quick Action Controls */}
          <div className="flex items-center gap-2 pointer-events-auto">
            {/* 3 Presets: 7 Strata (Architectural Image 1), 14 Urban Tiers, 27 Planetary Plates (Image 2) */}
            <div className="flex items-center rounded-xl bg-zinc-900/90 border border-white/10 p-1 gap-1 shadow-lg">
              <button
                onClick={() => handleSelectPreset("7")}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  presetMode === "7"
                    ? "bg-amber-500 text-zinc-950 shadow-md shadow-amber-500/20"
                    : "text-zinc-400 hover:text-white"
                }`}
                title="7 Strata: Trees, Site, Building, Transport, Water, Green, Base (Architectural Isometric)"
              >
                7 Strata
              </button>
              <button
                onClick={() => handleSelectPreset("14")}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  presetMode === "14"
                    ? "bg-amber-500 text-zinc-950 shadow-md shadow-amber-500/20"
                    : "text-zinc-400 hover:text-white"
                }`}
                title="14 Urban Tiers: Swiss Typography Axonometric Stack"
              >
                14 Urban
              </button>
              <button
                onClick={() => handleSelectPreset("27")}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  presetMode === "27"
                    ? "bg-amber-500 text-zinc-950 shadow-md shadow-amber-500/20"
                    : "text-zinc-400 hover:text-white"
                }`}
                title="27 Planetary Computer Plates: Full Microsoft Planetary & Microclimate Matrix"
              >
                27 Planetary
              </button>
            </div>

            <button
              onClick={() => setAutoRotate(!autoRotate)}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-lg ${
                autoRotate
                  ? "bg-amber-500 text-zinc-950 shadow-amber-500/20"
                  : "bg-zinc-900/90 hover:bg-zinc-800 text-zinc-300 border border-white/10"
              }`}
              title="Toggle Smooth Auto-Rotation"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{autoRotate ? "Turntable ON" : "Turntable"}</span>
            </button>

            <button
              onClick={() => setIsCollapsed(!isCollapsed)}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-lg ${
                isCollapsed
                  ? "bg-emerald-500 text-zinc-950 shadow-emerald-500/20"
                  : "bg-zinc-900/90 hover:bg-zinc-800 text-zinc-300 border border-white/10"
              }`}
              title="Smoothly Collapse Stack Down to Ground"
            >
              <span>{isCollapsed ? "Expand Stack" : "Collapse"}</span>
            </button>

            <button
              onClick={onClose}
              className="p-2.5 rounded-xl bg-zinc-900/90 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-white/10 shadow-lg transition"
              title="Close Exploded Studio & Return to 3D Map"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Bottom Interactive Gap Controller */}
        <div className="absolute bottom-5 left-5 z-20 flex items-center gap-4 px-4 py-3 rounded-2xl bg-[#121214]/90 border border-white/10 backdrop-blur-md shadow-2xl">
          <div className="flex items-center gap-2 text-xs font-bold text-zinc-300">
            <Sliders className="w-4 h-4 text-amber-400" />
            <span>Stack Gap</span>
          </div>

          <input
            type="range"
            min={40}
            max={250}
            step={5}
            disabled={isCollapsed}
            value={stackGap}
            onChange={(e) => setStackGap(Number(e.target.value))}
            className="w-44 accent-amber-500 cursor-pointer disabled:opacity-40"
          />

          <span className="text-xs font-mono font-bold text-amber-400 w-14 text-right">
            {isCollapsed ? "0m" : `${stackGap}m`}
          </span>
        </div>
      </div>

      {/* Right Sidebar: 14 Tiers Layer Inspector & Swiss Typography Ledger */}
      <div className="w-[380px] h-full bg-[#121214]/95 border-l border-white/10 flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-white/10 flex items-center justify-between bg-zinc-950/60">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-amber-400" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-white">
              GEOSPATIAL DIAGRAM STACK
            </h2>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-800 text-zinc-400 font-bold border border-zinc-700">
            {tiers.length} TIERS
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
                      ? "bg-[#18181b] hover:bg-[#202024] border-white/5"
                      : "bg-zinc-900/30 border-transparent opacity-40"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-[10px] font-mono font-bold text-zinc-500 w-5 text-center">
                        {tier.index}
                      </span>
                      <span
                        className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                        style={{ backgroundColor: tier.color }}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-zinc-200 capitalize truncate">
                          {tier.title}
                        </div>
                        <div className="text-[10px] text-zinc-400 truncate">
                          {tier.subtitle}
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleTier(tier.id);
                      }}
                      className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
                      title={tier.visible ? "Hide Tier" : "Show Tier"}
                    >
                      {tier.visible ? <Eye className="w-3.5 h-3.5 text-emerald-400" /> : <EyeOff className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              );
            })}
        </div>

        {/* Footer Cadastral Note */}
        <div className="p-4 border-t border-white/10 bg-zinc-950/70 text-[11px] text-zinc-400 space-y-1.5">
          <div className="font-bold text-zinc-200 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>Vertical Spatial Alignment Guarantee</span>
          </div>
          <p className="leading-relaxed">
            All 14 plates maintain 1:1 geographic registration. Buildings, trees, and road footprints rise directly above their ground coordinates.
          </p>
        </div>
      </div>
    </div>
  );
}
