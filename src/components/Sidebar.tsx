"use client";

import React, { useRef, useState } from "react";
import {
  Building2,
  Route,
  Droplets,
  Network,
  TrainFront,
  Landmark,
  Upload,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Settings,
  MapPin,
  Box,
  TreeDeciduous,
  Layers
} from "lucide-react";
import { LayerState, BaseMapStyle, ImportedLayer, Mesh3DSource, DigitalTwinStyle } from "@/types/map";
import { BENGALURU_LOCATIONS } from "@/data/bengaluru-locations";
import { BuildingConfig, SiteEvaluationResult } from "@/types/due-diligence";
import DueDiligencePanel from "./DueDiligencePanel";
import UrbanExportPanel, { UrbanRenderStyle } from "./UrbanExportPanel";

interface SidebarProps {
  layers: LayerState;
  onToggleLayer: (layer: keyof LayerState) => void;
  onSetAllLayers?: (state: boolean) => void;
  onFocusLayer: (layer: keyof LayerState) => void;
  baseMap: BaseMapStyle;
  onChangeBaseMap: (style: BaseMapStyle) => void;
  meshSource: Mesh3DSource;
  onSwitchMeshSource: (source: Mesh3DSource) => void;
  twinStyle: DigitalTwinStyle;
  onSwitchTwinStyle: (style: DigitalTwinStyle) => void;
  importedLayers: ImportedLayer[];
  onToggleImportedLayer: (id: string) => void;
  onRemoveImportedLayer: (id: string) => void;
  onFlyToImportedLayer: (layer: ImportedLayer) => void;
  onFileUpload: (file: File) => void;
  onLoadSample: (type: "geojson" | "kml") => void;
  onSelectLocation: (lat: number, lon: number, height?: number, pitch?: number, heading?: number) => void;
  onOpenTokenModal: () => void;
  hasIonToken: boolean;
  // Land Due Diligence & Building Planner Props
  currentLat?: number;
  currentLon?: number;
  currentElevation?: number;
  isPickingLocation?: boolean;
  onTogglePickLocation?: () => void;
  onSelectSite?: (lat: number, lon: number) => void;
  onPreview3DBuilding?: (config: BuildingConfig, lat: number, lon: number, result: SiteEvaluationResult) => void;
  onClear3DBuilding?: () => void;
  isDrawingPlot?: boolean;
  plotCorners?: [number, number][];
  onToggleDrawPlot?: () => void;
  onClearPlotCorners?: () => void;
  onUndoPlotCorner?: () => void;
  onSetCustomCorners?: (corners: [number, number][]) => void;
  proposedBuilding?: {
    name: string;
    storeys: number;
    height: number;
    coordinates: [number, number][];
  } | null;
  onOpenUrbanStudio?: () => void;
  onOpenArchiMap?: () => void;
  onOpenArchiInspector?: () => void;
}

export default function Sidebar({
  layers,
  onToggleLayer,
  onSetAllLayers,
  baseMap,
  onChangeBaseMap,
  twinStyle,
  onSwitchTwinStyle,
  onFileUpload,
  onSelectLocation,
  currentLat = 12.9716,
  currentLon = 77.5946,
  currentElevation = 920,
  isPickingLocation = false,
  onTogglePickLocation = () => {},
  onSelectSite = () => {},
  onPreview3DBuilding = () => {},
  onClear3DBuilding = () => {},
  isDrawingPlot = false,
  plotCorners = [],
  onToggleDrawPlot = () => {},
  onClearPlotCorners = () => {},
  onUndoPlotCorner = () => {},
  onSetCustomCorners = () => {},
  proposedBuilding = null,
  onOpenUrbanStudio,
  onOpenArchiMap,
  onOpenArchiInspector
}: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState<"build" | "urban3d" | "explore">("build");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onFileUpload(e.target.files[0]);
      e.target.value = "";
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      onFileUpload(e.dataTransfer.files[0]);
    }
  };

  return (
    <>
      {/* Toggle button when sidebar is collapsed */}
      {collapsed && (
        <button
          onClick={() => setCollapsed(false)}
          className="absolute top-4 left-4 z-40 px-3.5 py-2.5 bg-[#121214]/90 backdrop-blur-xl border border-white/10 text-zinc-200 hover:text-white rounded-xl shadow-2xl shadow-black/80 transition flex items-center gap-2 hover:border-emerald-500/50 group cursor-pointer"
          title="Open Menu"
        >
          <span className="w-2 h-2 rounded-full bg-emerald-400 group-hover:scale-125 transition" />
          <span className="text-xs font-semibold tracking-wide">Bengaluru 3D</span>
          <ChevronRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-emerald-400 transition" />
        </button>
      )}

      <aside
        className={`absolute top-4 left-4 z-40 w-[326px] max-w-[calc(100vw-2rem)] max-h-[calc(100vh-2rem)] bg-[#121214]/92 backdrop-blur-2xl border border-white/10 rounded-2xl flex flex-col transition-all duration-300 ease-out shadow-2xl shadow-black/90 text-zinc-200 select-none overflow-hidden ${
          collapsed ? "opacity-0 pointer-events-none -translate-x-8 scale-95" : "opacity-100 translate-x-0 scale-100"
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-white/5 bg-white/[0.02]">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-4 ring-emerald-500/20" />
            <div>
              <h1 className="font-bold text-xs tracking-tight text-zinc-100">
                Bengaluru 3D Digital Twin
              </h1>
              <span className="text-[10px] text-zinc-400">Urban Twin &amp; Due Diligence</span>
            </div>
          </div>
          <button
            onClick={() => setCollapsed(true)}
            className="p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-white/10 transition"
            title="Minimize Panel"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>

        {/* Primary Tabs: 3 Clear Options */}
        <div className="flex border-b border-[#2d2d33] bg-[#141416] p-1.5 gap-1">
          <button
            onClick={() => setActiveTab("build")}
            className={`flex-1 py-2 px-1 rounded-lg text-center font-semibold text-xs transition flex items-center justify-center gap-1.5 ${
              activeTab === "build"
                ? "bg-emerald-600 text-white shadow"
                : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50"
            }`}
          >
            <Building2 className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Plan Plot</span>
          </button>
          <button
            onClick={() => setActiveTab("urban3d")}
            className={`flex-1 py-2 px-1 rounded-lg text-center font-semibold text-xs transition flex items-center justify-center gap-1.5 ${
              activeTab === "urban3d"
                ? "bg-indigo-600 text-white shadow"
                : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50"
            }`}
          >
            <Box className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Urban 3D</span>
          </button>
          <button
            onClick={() => setActiveTab("explore")}
            className={`flex-1 py-2 px-1 rounded-lg text-center font-semibold text-xs transition flex items-center justify-center gap-1.5 ${
              activeTab === "explore"
                ? "bg-purple-600 text-white shadow border border-purple-500"
                : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50"
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-purple-300 shrink-0" />
            <span className="truncate">GIS Layers</span>
          </button>
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-4 text-xs">
          {/* TAB 1: PLAN A PLOT & DUE DILIGENCE */}
          {activeTab === "build" && (
            <div className="space-y-3">
              {onOpenArchiInspector && (
                <button
                  onClick={onOpenArchiInspector}
                  className="w-full p-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-zinc-950 font-bold text-xs flex items-center justify-between shadow-lg shadow-amber-500/20 transition cursor-pointer"
                  title="Open 1:1 archiMap parcel inspector with coordinates, locator map and transit metrics"
                >
                  <div className="flex items-center gap-2">
                    <span>📍</span>
                    <span>archiMap Site Intelligence</span>
                  </div>
                  <span className="text-[10px] font-mono bg-zinc-950/20 px-1.5 py-0.5 rounded">
                    Inspect &rarr;
                  </span>
                </button>
              )}
              <DueDiligencePanel
                currentLat={currentLat}
                currentLon={currentLon}
                currentElevation={currentElevation}
                isPickingLocation={isPickingLocation}
                onTogglePickLocation={onTogglePickLocation}
                onSelectSite={onSelectSite}
                onPreview3DBuilding={onPreview3DBuilding}
                onClear3DBuilding={onClear3DBuilding}
                isDrawingPlot={isDrawingPlot}
                plotCorners={plotCorners}
                onToggleDrawPlot={onToggleDrawPlot}
                onClearPlotCorners={onClearPlotCorners}
                onUndoPlotCorner={onUndoPlotCorner}
                onSetCustomCorners={onSetCustomCorners}
              />
            </div>
          )}

          {/* TAB 2: URBAN 3D EXPORT & GENERATOR (UrbanExport & GeoLibre) */}
          {activeTab === "urban3d" && (
            <div className="space-y-3">
              {onOpenArchiMap && (
                <button
                  onClick={onOpenArchiMap}
                  className="w-full p-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-zinc-950 font-bold text-xs flex items-center justify-between shadow-lg shadow-amber-500/20 transition group cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <span>☀️</span>
                    <span>archiMap Environmental Analysis</span>
                  </div>
                  <span className="text-[10px] font-mono bg-zinc-950/20 px-1.5 py-0.5 rounded">
                    Open &rarr;
                  </span>
                </button>
              )}
              <UrbanExportPanel
                currentLat={currentLat}
                currentLon={currentLon}
                currentElevation={currentElevation}
                activeRenderStyle={twinStyle as UrbanRenderStyle}
                onSelectRenderStyle={(style) => onSwitchTwinStyle(style as DigitalTwinStyle)}
                show3DTrees={layers.trees}
                onToggle3DTrees={() => onToggleLayer("trees")}
                proposedBuilding={proposedBuilding}
                plotCorners={plotCorners}
                onFlyToPrecinct={(lat, lon) => onSelectLocation(lat, lon, 750, -35, 10)}
                onOpenStudio={onOpenUrbanStudio}
              />
            </div>
          )}

          {/* TAB 3: EXPLORE CITY */}
          {activeTab === "explore" && (
            <div className="space-y-4">
              {/* Citywide GIS Layer Toggles (Prominent First Section) */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-semibold text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-purple-400" />
                    City Features (Tick / Untick)
                  </span>
                  {onSetAllLayers && (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => onSetAllLayers(true)}
                        className="text-[10px] px-1.5 py-0.5 rounded bg-purple-600/30 hover:bg-purple-600/50 text-purple-200 border border-purple-500/30 cursor-pointer transition"
                        title="Enable all GIS layers"
                      >
                        ✓ All
                      </button>
                      <button
                        onClick={() => onSetAllLayers(false)}
                        className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700 cursor-pointer transition"
                        title="Clear all GIS layers"
                      >
                        ✕ Clear
                      </button>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  {/* Metro */}
                  <div
                    onClick={() => onToggleLayer("metro")}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-[#202024] hover:bg-zinc-800 border border-[#2d2d33] transition cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <TrainFront className="w-4 h-4 text-purple-400" />
                      <div>
                        <div className="font-medium text-zinc-200 text-xs">Namma Metro Lines</div>
                        <div className="text-[10px] text-zinc-400">Purple, Green, Yellow &amp; Pink lines</div>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={layers.metro}
                      onChange={() => onToggleLayer("metro")}
                      className="rounded accent-purple-600 w-4 h-4 cursor-pointer"
                      onClick={(e) => e.stopPropagation()}
                    />
                  </div>

                  {/* Flyovers */}
                  <div
                    onClick={() => onToggleLayer("flyovers")}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-[#202024] hover:bg-zinc-800 border border-[#2d2d33] transition cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <Route className="w-4 h-4 text-orange-400" />
                      <div>
                        <div className="font-medium text-zinc-200 text-xs">Elevated Flyovers</div>
                        <div className="text-[10px] text-zinc-400">Electronic City, Hebbal, Silk Board</div>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={layers.flyovers}
                      onChange={() => onToggleLayer("flyovers")}
                      className="rounded accent-purple-600 w-4 h-4 cursor-pointer"
                      onClick={(e) => e.stopPropagation()}
                    />
                  </div>

                  {/* Surface Roads */}
                  <div
                    onClick={() => onToggleLayer("roads")}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-[#202024] hover:bg-zinc-800 border border-[#2d2d33] transition cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <Route className="w-4 h-4 text-amber-400" />
                      <div>
                        <div className="font-medium text-zinc-200 text-xs">Roads &amp; Streets</div>
                        <div className="text-[10px] text-zinc-400">Main arterials and ring roads</div>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={layers.roads}
                      onChange={() => onToggleLayer("roads")}
                      className="rounded accent-purple-600 w-4 h-4 cursor-pointer"
                      onClick={(e) => e.stopPropagation()}
                    />
                  </div>

                  {/* Lakes */}
                  <div
                    onClick={() => onToggleLayer("lakes")}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-[#202024] hover:bg-zinc-800 border border-[#2d2d33] transition cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <Droplets className="w-4 h-4 text-sky-400" />
                      <div>
                        <div className="font-medium text-zinc-200 text-xs">Lakes &amp; Water Bodies</div>
                        <div className="text-[10px] text-zinc-400">Bellandur, Ulsoor, Sankey tank</div>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={layers.lakes}
                      onChange={() => onToggleLayer("lakes")}
                      className="rounded accent-purple-600 w-4 h-4 cursor-pointer"
                      onClick={(e) => e.stopPropagation()}
                    />
                  </div>

                  {/* Parks & Green Spaces */}
                  <div
                    onClick={() => onToggleLayer("parks")}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-[#202024] hover:bg-zinc-800 border border-[#2d2d33] transition cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <TreeDeciduous className="w-4 h-4 text-emerald-400" />
                      <div>
                        <div className="font-medium text-zinc-200 text-xs">Parks &amp; Green Spaces</div>
                        <div className="text-[10px] text-zinc-400">Cubbon Park, Lalbagh, localized parks</div>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={layers.parks}
                      onChange={() => onToggleLayer("parks")}
                      className="rounded accent-purple-600 w-4 h-4 cursor-pointer"
                      onClick={(e) => e.stopPropagation()}
                    />
                  </div>

                  {/* Stormwater Drains */}
                  <div
                    onClick={() => onToggleLayer("drains")}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-[#202024] hover:bg-zinc-800 border border-[#2d2d33] transition cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <Network className="w-4 h-4 text-cyan-400" />
                      <div>
                        <div className="font-medium text-zinc-200 text-xs">Stormwater Drains (Rajakaluves)</div>
                        <div className="text-[10px] text-zinc-400">Primary drainage channels</div>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={layers.drains}
                      onChange={() => onToggleLayer("drains")}
                      className="rounded accent-purple-600 w-4 h-4 cursor-pointer"
                      onClick={(e) => e.stopPropagation()}
                    />
                  </div>

                  {/* Municipal Wards */}
                  <div
                    onClick={() => onToggleLayer("wards")}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-[#202024] hover:bg-zinc-800 border border-[#2d2d33] transition cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <Landmark className="w-4 h-4 text-indigo-400" />
                      <div>
                        <div className="font-medium text-zinc-200 text-xs">243 BBMP Municipal Wards</div>
                        <div className="text-[10px] text-zinc-400">Ward boundaries &amp; administrative zones</div>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={layers.wards}
                      onChange={() => onToggleLayer("wards")}
                      className="rounded accent-purple-600 w-4 h-4 cursor-pointer"
                      onClick={(e) => e.stopPropagation()}
                    />
                  </div>

                  {/* 3D Buildings */}
                  <div
                    onClick={() => onToggleLayer("buildings")}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-[#202024] hover:bg-zinc-800 border border-[#2d2d33] transition cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-amber-400" />
                      <div>
                        <div className="font-medium text-zinc-200 text-xs">3D Buildings</div>
                        <div className="text-[10px] text-zinc-400">Citywide building geometry</div>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={layers.buildings}
                      onChange={() => onToggleLayer("buildings")}
                      className="rounded accent-purple-600 w-4 h-4 cursor-pointer"
                      onClick={(e) => e.stopPropagation()}
                    />
                  </div>

                  {/* Landmark Labels & Pins */}
                  <div
                    onClick={() => onToggleLayer("landmarks")}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-[#202024] hover:bg-zinc-800 border border-[#2d2d33] transition cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-sky-400" />
                      <div>
                        <div className="font-medium text-zinc-200 text-xs">Landmark Labels &amp; Pins</div>
                        <div className="text-[10px] text-zinc-400">Vidhana Soudha, UB City, stadiums</div>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={layers.landmarks}
                      onChange={() => onToggleLayer("landmarks")}
                      className="rounded accent-purple-600 w-4 h-4 cursor-pointer"
                      onClick={(e) => e.stopPropagation()}
                    />
                  </div>

                  {/* 3D Trees & Vegetation */}
                  <div
                    onClick={() => onToggleLayer("trees")}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-[#202024] hover:bg-zinc-800 border border-[#2d2d33] transition cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <TreeDeciduous className="w-4 h-4 text-emerald-400" />
                      <div>
                        <div className="font-medium text-zinc-200 text-xs">3D Trees &amp; Greenery</div>
                        <div className="text-[10px] text-zinc-400">Cubbon Park, Lalbagh &amp; avenues</div>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={layers.trees}
                      onChange={() => onToggleLayer("trees")}
                      className="rounded accent-purple-600 w-4 h-4 cursor-pointer"
                      onClick={(e) => e.stopPropagation()}
                    />
                  </div>
                </div>
              </div>

              {/* Popular Neighborhoods */}
              <div className="pt-3 border-t border-[#2d2d33]">
                <span className="text-[11px] font-semibold text-zinc-300 uppercase tracking-wider block mb-2">
                  Jump to Popular Area
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {BENGALURU_LOCATIONS.slice(0, 10).map((loc) => (
                    <button
                      key={loc.name}
                      onClick={() => onSelectLocation(loc.lat, loc.lon, loc.height, loc.pitch, loc.heading)}
                      className="p-2 rounded-lg bg-[#202024] hover:bg-zinc-800 border border-[#2d2d33] hover:border-zinc-500 text-left transition group"
                    >
                      <div className="font-medium text-zinc-200 group-hover:text-white truncate text-xs flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-emerald-400 shrink-0" />
                        <span className="truncate">{loc.name}</span>
                      </div>
                      <div className="text-[10px] text-zinc-400 truncate mt-0.5">
                        {loc.category}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ADVANCED SETTINGS & GIS IMPORT (COLLAPSED BY DEFAULT) */}
        <div className="border-t border-[#2d2d33] bg-[#141416]">
          <button
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="w-full p-2.5 flex items-center justify-between text-zinc-400 hover:text-zinc-200 text-xs transition"
          >
            <span className="flex items-center gap-1.5 font-medium">
              <Settings className="w-3.5 h-3.5 text-zinc-400" />
              Advanced Map &amp; GIS Settings
            </span>
            {showAdvanced ? (
              <ChevronDown className="w-4 h-4" />
            ) : (
              <ChevronUp className="w-4 h-4" />
            )}
          </button>

          {showAdvanced && (
            <div className="p-3 pt-0 space-y-3 text-[11px] border-t border-[#2d2d33]/50 max-h-64 overflow-y-auto">
              {/* Map Style */}
              <div className="pt-2">
                <span className="text-zinc-400 text-[10px] uppercase font-semibold block mb-1.5">
                  Base Map Cartography
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    onClick={() => onChangeBaseMap("osm")}
                    className={`p-1.5 rounded border text-left transition ${
                      baseMap === "osm" || baseMap === "google-streets"
                        ? "bg-amber-400/20 border-amber-400 text-amber-300 font-medium"
                        : "bg-[#202024] border-[#2d2d33] text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    🗺️ OpenStreetMap 3D
                  </button>
                  <button
                    onClick={() => onChangeBaseMap("google-hybrid")}
                    className={`p-1.5 rounded border text-left transition ${
                      baseMap === "google-hybrid" || baseMap === "aerial"
                        ? "bg-amber-400/20 border-amber-400 text-amber-300 font-medium"
                        : "bg-[#202024] border-[#2d2d33] text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    🛰️ Satellite Map
                  </button>
                </div>
              </div>

              {/* 3D Visual Style */}
              <div>
                <span className="text-zinc-400 text-[10px] uppercase font-semibold block mb-1.5">
                  3D Visual Styling
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    onClick={() => onSwitchTwinStyle("architectural")}
                    className={`p-1.5 rounded border text-left transition ${
                      twinStyle === "architectural"
                        ? "bg-zinc-800 border-emerald-500 text-emerald-300 font-medium"
                        : "bg-[#202024] border-[#2d2d33] text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    Clean White
                  </button>
                  <button
                    onClick={() => onSwitchTwinStyle("cyber-dark")}
                    className={`p-1.5 rounded border text-left transition ${
                      twinStyle === "cyber-dark"
                        ? "bg-zinc-800 border-emerald-500 text-emerald-300 font-medium"
                        : "bg-[#202024] border-[#2d2d33] text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    Night Cyber
                  </button>
                </div>
              </div>

              {/* GIS File Upload */}
              <div>
                <span className="text-zinc-400 text-[10px] uppercase font-semibold block mb-1.5">
                  Upload Spatial File (.geojson, .kml)
                </span>
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border border-dashed ${
                    isDragging
                      ? "border-emerald-500 bg-emerald-950/20"
                      : "border-zinc-700 hover:border-zinc-500 bg-[#202024]"
                  } rounded-lg p-2.5 text-center cursor-pointer transition`}
                >
                  <Upload className="w-4 h-4 mx-auto text-zinc-400 mb-1" />
                  <span className="text-[10px] text-zinc-300">Click or drop file to load</span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".geojson,.json,.kml,.kmz"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}