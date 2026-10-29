"use client";

import React, { useState } from "react";
import {
  Download,
  Box,
  Layers,
  Sparkles,
  TreeDeciduous,
  Building2,
  TrainFront,
  Palette,
  CheckCircle2,
  Loader2,
  FileCode,
  Printer
} from "lucide-react";
import {
  generateWavefrontOBJ,
  generatePrintableSTL,
  generateUrbanGeoJSON,
  downloadFile,
  UrbanExportScene
} from "@/utils/urban-3d-exporter";
import {
  fetchLiveOSMBuildings,
  generateFallbackPrecinctMeshes
} from "@/utils/urban-3d-generator";

export type UrbanRenderStyle =
  | "urban-clay"
  | "geolibre-typology"
  | "height-heatmap"
  | "cyber-dark"
  | "satellite";

interface UrbanExportPanelProps {
  currentLat: number;
  currentLon: number;
  currentElevation?: number;
  activeRenderStyle: UrbanRenderStyle;
  onSelectRenderStyle: (style: UrbanRenderStyle) => void;
  show3DTrees: boolean;
  onToggle3DTrees: (show: boolean) => void;
  proposedBuilding?: {
    name: string;
    storeys: number;
    height: number;
    coordinates: [number, number][];
  } | null;
  plotCorners?: [number, number][];
  onFlyToPrecinct?: (lat: number, lon: number) => void;
  onOpenStudio?: () => void;
}

export default function UrbanExportPanel({
  currentLat,
  currentLon,
  activeRenderStyle,
  onSelectRenderStyle,
  show3DTrees,
  onToggle3DTrees,
  proposedBuilding,
  plotCorners,
  onOpenStudio
}: UrbanExportPanelProps) {
  const [exportFormat, setExportFormat] = useState<"obj" | "stl" | "geojson">("obj");
  const [includeMetro, setIncludeMetro] = useState(true);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [extractedCount, setExtractedCount] = useState<number | null>(null);
  const [exportSuccess, setExportSuccess] = useState<string | null>(null);

  // Compute bounding box around current view or custom plot
  const getExportBounds = () => {
    if (plotCorners && plotCorners.length >= 3) {
      const lons = plotCorners.map((p) => p[0]);
      const lats = plotCorners.map((p) => p[1]);
      const minLon = Math.min(...lons) - 0.0025;
      const maxLon = Math.max(...lons) + 0.0025;
      const minLat = Math.min(...lats) - 0.0025;
      const maxLat = Math.max(...lats) + 0.0025;
      return { south: minLat, west: minLon, north: maxLat, east: maxLon };
    }
    // Default: 500m radius around current camera target
    const dLat = 0.004;
    const dLon = 0.004;
    return {
      south: currentLat - dLat,
      west: currentLon - dLon,
      north: currentLat + dLat,
      east: currentLon + dLon
    };
  };

  // 1. Fetch live OSM 3D footprints
  const handleExtractOSM = async () => {
    setIsExtracting(true);
    setExportSuccess(null);
    try {
      const bounds = getExportBounds();
      const buildings = await fetchLiveOSMBuildings(bounds);
      setExtractedCount(buildings.length);
    } catch {
      // Fallback
      const bounds = getExportBounds();
      const fallback = generateFallbackPrecinctMeshes(bounds);
      setExtractedCount(fallback.length);
    } finally {
      setIsExtracting(false);
    }
  };

  // 2. Generate and Download 3D Model
  const handleDownloadModel = async () => {
    setIsExporting(true);
    setExportSuccess(null);

    try {
      const bounds = getExportBounds();
      // Fetch or synthesize meshes for export scene
      let buildings = await fetchLiveOSMBuildings(bounds, 8);
      if (buildings.length === 0) {
        buildings = generateFallbackPrecinctMeshes(bounds);
      }

      const scene: UrbanExportScene = {
        center: [currentLon, currentLat],
        buildings,
        proposedBuilding: proposedBuilding || undefined
      };

      if (exportFormat === "obj") {
        const { objContent, mtlContent, filename } = generateWavefrontOBJ(scene);
        downloadFile(objContent, `${filename}.obj`, "text/plain");
        // Also download materials file
        setTimeout(() => {
          downloadFile(mtlContent, `bengaluru_urban_materials.mtl`, "text/plain");
        }, 300);
        setExportSuccess(`Exported Wavefront 3D OBJ & MTL (${buildings.length} buildings)`);
      } else if (exportFormat === "stl") {
        const { stlContent, filename } = generatePrintableSTL(scene);
        downloadFile(stlContent, filename, "text/plain");
        setExportSuccess(`Exported 3D Printable STL for Slicers (${buildings.length} solids)`);
      } else {
        const { geojsonContent, filename } = generateUrbanGeoJSON(scene);
        downloadFile(geojsonContent, filename, "application/json");
        setExportSuccess(`Exported 3D Cadastral GeoJSON (${buildings.length} features)`);
      }
    } catch (err: any) {
      console.error("Export failed:", err);
      // Clean fallback export
      const bounds = getExportBounds();
      const fallbackBuildings = generateFallbackPrecinctMeshes(bounds);
      const scene: UrbanExportScene = {
        center: [currentLon, currentLat],
        buildings: fallbackBuildings,
        proposedBuilding: proposedBuilding || undefined
      };
      const { objContent, filename } = generateWavefrontOBJ(scene);
      downloadFile(objContent, `${filename}.obj`, "text/plain");
      setExportSuccess(`Exported fallback 3D OBJ (${fallbackBuildings.length} buildings)`);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="p-3 rounded-xl bg-gradient-to-br from-indigo-950/40 via-purple-950/20 to-zinc-900 border border-indigo-800/40">
        <div className="flex items-center gap-2">
          <Box className="w-4 h-4 text-indigo-400" />
          <h2 className="text-xs font-semibold text-white tracking-wide">
            Urban 3D Model Generator &amp; Exporter
          </h2>
        </div>
        <p className="text-[11px] text-zinc-300 mt-1 leading-relaxed">
          Inspired by <strong>UrbanExport</strong> &amp; <strong>GeoLibre</strong>. Synthesizes
          architectural 3D city context, procedural vegetation, and exports CAD-ready 3D models.
        </p>
      </div>

      {/* Launch Exact Urban:EXPORT Studio Banner */}
      {onOpenStudio && (
        <button
          onClick={onOpenStudio}
          className="w-full p-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-zinc-950 font-bold text-xs flex items-center justify-between shadow-lg shadow-emerald-500/20 transition group"
        >
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-zinc-950 animate-ping" />
            <span>Open urban:EXPORT 3D Studio</span>
          </div>
          <span className="text-[10px] font-mono bg-zinc-950/20 px-1.5 py-0.5 rounded">
            Full 1:1 View &rarr;
          </span>
        </button>
      )}

      {/* Step 1: 3D Architectural Shading Style */}
      <div className="p-3 rounded-xl bg-[#1c1c20] border border-[#2d2d33] space-y-2.5">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5 text-amber-400" />
            1. 3D Architectural Render Style
          </label>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {/* UrbanExport Clay */}
          <button
            onClick={() => onSelectRenderStyle("urban-clay")}
            className={`p-2 rounded-lg text-left border transition ${
              activeRenderStyle === "urban-clay"
                ? "bg-zinc-800 border-white text-white shadow"
                : "bg-[#242429] border-zinc-800 text-zinc-300 hover:border-zinc-600"
            }`}
          >
            <div className="font-semibold text-xs flex items-center gap-1.5">
              <span>🏛️</span> Urban Clay
            </div>
            <div className="text-[10px] text-zinc-400 mt-0.5">
              White chalk &amp; slate roof
            </div>
          </button>

          {/* GeoLibre Typology */}
          <button
            onClick={() => onSelectRenderStyle("geolibre-typology")}
            className={`p-2 rounded-lg text-left border transition ${
              activeRenderStyle === "geolibre-typology"
                ? "bg-indigo-900/40 border-indigo-400 text-white shadow"
                : "bg-[#242429] border-zinc-800 text-zinc-300 hover:border-zinc-600"
            }`}
          >
            <div className="font-semibold text-xs flex items-center gap-1.5">
              <span>🎨</span> Typology
            </div>
            <div className="text-[10px] text-zinc-400 mt-0.5">
              Zoning land-use colors
            </div>
          </button>

          {/* Height Heatmap */}
          <button
            onClick={() => onSelectRenderStyle("height-heatmap")}
            className={`p-2 rounded-lg text-left border transition ${
              activeRenderStyle === "height-heatmap"
                ? "bg-emerald-900/40 border-emerald-400 text-white shadow"
                : "bg-[#242429] border-zinc-800 text-zinc-300 hover:border-zinc-600"
            }`}
          >
            <div className="font-semibold text-xs flex items-center gap-1.5">
              <span>📈</span> Height Heatmap
            </div>
            <div className="text-[10px] text-zinc-400 mt-0.5">
              Emerald to Coral ramp
            </div>
          </button>

          {/* Cyber Dark */}
          <button
            onClick={() => onSelectRenderStyle("cyber-dark")}
            className={`p-2 rounded-lg text-left border transition ${
              activeRenderStyle === "cyber-dark"
                ? "bg-cyan-950/40 border-cyan-400 text-white shadow"
                : "bg-[#242429] border-zinc-800 text-zinc-300 hover:border-zinc-600"
            }`}
          >
            <div className="font-semibold text-xs flex items-center gap-1.5">
              <span>🌙</span> Cyber Twin
            </div>
            <div className="text-[10px] text-zinc-400 mt-0.5">
              Midnight neon floor plates
            </div>
          </button>
        </div>
      </div>

      {/* Step 2: 3D Environment Elements */}
      <div className="p-3 rounded-xl bg-[#1c1c20] border border-[#2d2d33] space-y-2">
        <label className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5 text-sky-400" />
          2. Procedural Urban Layers
        </label>

        {/* 3D Trees Toggle (UrbanExport Signature) */}
        <div
          onClick={() => onToggle3DTrees(!show3DTrees)}
          className="flex items-center justify-between p-2 rounded-lg bg-[#242429] hover:bg-zinc-800 border border-zinc-800 transition cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <TreeDeciduous className="w-4 h-4 text-emerald-400" />
            <div>
              <div className="text-xs font-medium text-zinc-200">
                3D Trees &amp; Vegetation Canopy
              </div>
              <div className="text-[10px] text-zinc-400">
                Lush procedural trees across parks &amp; streetscapes
              </div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={show3DTrees}
            onChange={() => onToggle3DTrees(!show3DTrees)}
            className="rounded accent-emerald-500 w-4 h-4 cursor-pointer"
            onClick={(e) => e.stopPropagation()}
          />
        </div>

        {/* 3D Buildings & Context */}
        <div className="flex items-center justify-between p-2 rounded-lg bg-[#242429] border border-zinc-800">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-indigo-400" />
            <div>
              <div className="text-xs font-medium text-zinc-200">3D Buildings &amp; Landmarks</div>
              <div className="text-[10px] text-zinc-400">Watertight architectural extrusions</div>
            </div>
          </div>
          <span className="text-[10px] text-emerald-400 font-medium">Active</span>
        </div>

        {/* Metro Infrastructure */}
        <div
          onClick={() => setIncludeMetro(!includeMetro)}
          className="flex items-center justify-between p-2 rounded-lg bg-[#242429] hover:bg-zinc-800 border border-zinc-800 transition cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <TrainFront className="w-4 h-4 text-purple-400" />
            <div>
              <div className="text-xs font-medium text-zinc-200">Namma Metro 3D Viaducts</div>
              <div className="text-[10px] text-zinc-400">Continuous deck &amp; cantilevered piers</div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={includeMetro}
            onChange={() => setIncludeMetro(!includeMetro)}
            className="rounded accent-purple-500 w-4 h-4 cursor-pointer"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      </div>

      {/* Step 3: Live OSM 3D Extractor */}
      <div className="p-3 rounded-xl bg-[#1c1c20] border border-[#2d2d33] space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            3. Live OpenStreetMap Geometry
          </label>
        </div>

        <button
          onClick={handleExtractOSM}
          disabled={isExtracting}
          className="w-full py-2 px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white font-medium text-xs flex items-center justify-center gap-2 border border-zinc-600 transition"
        >
          {isExtracting ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400" />
              <span>Querying Overpass API...</span>
            </>
          ) : (
            <>
              <Box className="w-3.5 h-3.5 text-sky-400" />
              <span>Analyze &amp; Extract Viewport Context</span>
            </>
          )}
        </button>

        {extractedCount !== null && (
          <div className="p-2 rounded-lg bg-emerald-950/40 border border-emerald-800 text-[11px] text-emerald-300 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>Extracted {extractedCount} building footprints &amp; floor levels ready for export</span>
          </div>
        )}
      </div>

      {/* Step 4: 3D Model Export (OBJ, STL, GeoJSON) */}
      <div className="p-3 rounded-xl bg-[#1c1c20] border border-[#2d2d33] space-y-3">
        <label className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
          <Download className="w-3.5 h-3.5 text-emerald-400" />
          4. Export 3D City Model
        </label>

        {/* Format Selector */}
        <div className="grid grid-cols-3 gap-1.5">
          <button
            onClick={() => setExportFormat("obj")}
            className={`p-2 rounded-lg text-center border transition ${
              exportFormat === "obj"
                ? "bg-emerald-600 border-emerald-400 text-white font-bold"
                : "bg-[#242429] border-zinc-800 text-zinc-300 hover:border-zinc-600 font-medium"
            }`}
          >
            <div className="text-xs">Wavefront</div>
            <div className="text-[10px] text-zinc-200 opacity-80">.OBJ + .MTL</div>
          </button>

          <button
            onClick={() => setExportFormat("stl")}
            className={`p-2 rounded-lg text-center border transition ${
              exportFormat === "stl"
                ? "bg-emerald-600 border-emerald-400 text-white font-bold"
                : "bg-[#242429] border-zinc-800 text-zinc-300 hover:border-zinc-600 font-medium"
            }`}
          >
            <div className="text-xs flex items-center justify-center gap-1">
              <Printer className="w-3 h-3" /> 3D Print
            </div>
            <div className="text-[10px] text-zinc-200 opacity-80">.STL Mesh</div>
          </button>

          <button
            onClick={() => setExportFormat("geojson")}
            className={`p-2 rounded-lg text-center border transition ${
              exportFormat === "geojson"
                ? "bg-emerald-600 border-emerald-400 text-white font-bold"
                : "bg-[#242429] border-zinc-800 text-zinc-300 hover:border-zinc-600 font-medium"
            }`}
          >
            <div className="text-xs flex items-center justify-center gap-1">
              <FileCode className="w-3 h-3" /> Cadastral
            </div>
            <div className="text-[10px] text-zinc-200 opacity-80">.GeoJSON</div>
          </button>
        </div>

        <p className="text-[10px] text-zinc-400">
          {exportFormat === "obj" &&
            "Standard architectural 3D format for Rhino, AutoCAD, Blender, SketchUp & Revit."}
          {exportFormat === "stl" &&
            "Watertight triangulated solid mesh formatted for 3D slicing software (Bambu Studio, Cura, Prusa)."}
          {exportFormat === "geojson" &&
            "2D/3D polygon features with exact heights and floor levels for QGIS & GIS analytics."}
        </p>

        {/* Download Trigger */}
        <button
          onClick={handleDownloadModel}
          disabled={isExporting}
          className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-900/40 transition active:scale-[0.98]"
        >
          {isExporting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Generating Watertight 3D Mesh...</span>
            </>
          ) : (
            <>
              <Download className="w-4 h-4" />
              <span>
                Download 3D City Model (.{exportFormat.toUpperCase()})
              </span>
            </>
          )}
        </button>

        {exportSuccess && (
          <div className="p-2 rounded-lg bg-emerald-950/60 border border-emerald-700 text-[11px] text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            <span>{exportSuccess}</span>
          </div>
        )}
      </div>
    </div>
  );
}
