"use client";

import React, { useRef, useState } from "react";
import {
  Building2,
  Route,
  Droplets,
  Network,
  Mountain,
  TrainFront,
  Trees,
  Landmark,
  Upload,
  Eye,
  EyeOff,
  Trash2,
  Navigation2,
  Key,
  ChevronLeft,
  ChevronRight,
  FileCode
} from "lucide-react";
import { LayerState, BaseMapStyle, ImportedLayer, Mesh3DSource, DigitalTwinStyle } from "@/types/map";
import { BENGALURU_LOCATIONS } from "@/data/bengaluru-locations";
import { BuildingConfig, SiteEvaluationResult } from "@/types/due-diligence";
import DueDiligencePanel from "./DueDiligencePanel";

interface SidebarProps {
  layers: LayerState;
  onToggleLayer: (layer: keyof LayerState) => void;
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
}

export default function Sidebar({
  layers,
  onToggleLayer,
  onFocusLayer,
  baseMap,
  onChangeBaseMap,
  meshSource,
  onSwitchMeshSource,
  twinStyle,
  onSwitchTwinStyle,
  importedLayers,
  onToggleImportedLayer,
  onRemoveImportedLayer,
  onFlyToImportedLayer,
  onFileUpload,
  onLoadSample,
  onSelectLocation,
  onOpenTokenModal,
  hasIonToken,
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
  onSetCustomCorners = () => {}
}: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState<"layers" | "build" | "import" | "places">("layers");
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
          className="absolute top-4 left-4 z-40 p-2 bg-[#1e1e22]/95 backdrop-blur border border-[#333338] text-zinc-300 hover:text-white rounded-md shadow-lg transition"
          title="Open Sidebar"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      )}

      <aside
        className={`absolute top-0 left-0 bottom-0 z-40 w-80 bg-[#18181b]/95 backdrop-blur border-r border-[#2d2d33] flex flex-col transition-transform duration-200 ease-in-out shadow-2xl text-zinc-200 select-none ${
          collapsed ? "-translate-x-full" : "translate-x-0"
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-3.5 border-b border-[#2d2d33]">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-emerald-500/20" />
              <h1 className="font-semibold text-sm tracking-tight text-zinc-100">
                Bengaluru 3D Digital Twin
              </h1>
            </div>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              12.9716° N, 77.5946° E • Exact Urban Twin
            </p>
          </div>
          <button
            onClick={() => setCollapsed(true)}
            className="p-1.5 text-zinc-400 hover:text-white rounded hover:bg-zinc-800 transition"
            title="Collapse Sidebar"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-[#2d2d33] bg-[#141416] text-[11px]">
          <button
            onClick={() => setActiveTab("layers")}
            className={`flex-1 py-2 text-center font-medium border-b-2 transition ${
              activeTab === "layers"
                ? "border-zinc-200 text-zinc-100 bg-zinc-800/40"
                : "border-transparent text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Twin Layers
          </button>
          <button
            onClick={() => setActiveTab("build")}
            className={`flex-1 py-2 text-center font-medium border-b-2 transition ${
              activeTab === "build"
                ? "border-emerald-500 text-emerald-300 bg-zinc-800/40"
                : "border-transparent text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Build &amp; Plan
          </button>
          <button
            onClick={() => setActiveTab("places")}
            className={`flex-1 py-2 text-center font-medium border-b-2 transition ${
              activeTab === "places"
                ? "border-zinc-200 text-zinc-100 bg-zinc-800/40"
                : "border-transparent text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Key Hubs
          </button>
          <button
            onClick={() => setActiveTab("import")}
            className={`flex-1 py-2 text-center font-medium border-b-2 transition ${
              activeTab === "import"
                ? "border-zinc-200 text-zinc-100 bg-zinc-800/40"
                : "border-transparent text-zinc-400 hover:text-zinc-200"
            }`}
          >
            GIS Import
          </button>
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-4 text-xs">
          {/* TAB: LAYERS */}
          {activeTab === "layers" && (
            <div className="space-y-4">
              <div>
                <span className="text-[11px] font-medium text-zinc-400 uppercase tracking-wider block mb-2">
                  3D Urban Infrastructure Layers
                </span>
                <div className="space-y-1.5">
                  {/* Buildings Toggle */}
                  <div className="flex items-center justify-between p-2.5 rounded-md bg-[#222226] hover:bg-[#28282e] border border-[#2d2d33] transition group">
                    <div
                      onClick={() => onToggleLayer("buildings")}
                      className="flex items-center gap-2.5 min-w-0 flex-1 mr-2 cursor-pointer"
                    >
                      <Building2 className="w-4 h-4 text-amber-400 shrink-0" />
                      <div className="min-w-0 flex-1 overflow-hidden">
                        <div className="font-medium text-zinc-200 truncate">3D Buildings</div>
                        <div className="text-[10px] text-zinc-400 truncate">
                          Architectural Cadastre & Heights
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onFocusLayer("buildings");
                        }}
                        title="Focus on Central Bengaluru 3D Buildings"
                        className="p-1 text-zinc-400 hover:text-white hover:bg-zinc-700/60 rounded transition"
                      >
                        <Navigation2 className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="checkbox"
                        checked={layers.buildings}
                        onChange={() => onToggleLayer("buildings")}
                        className="rounded accent-zinc-300 w-4 h-4 cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* 3D Metro Viaducts & Stations Toggle */}
                  <div className="flex items-center justify-between p-2.5 rounded-md bg-[#222226] hover:bg-[#28282e] border border-[#2d2d33] transition group">
                    <div
                      onClick={() => onToggleLayer("metro")}
                      className="flex items-center gap-2.5 min-w-0 flex-1 mr-2 cursor-pointer"
                    >
                      <TrainFront className="w-4 h-4 text-purple-400 shrink-0" />
                      <div className="min-w-0 flex-1 overflow-hidden">
                        <div className="font-medium text-zinc-200 truncate">3D Namma Metro Lines</div>
                        <div className="text-[10px] text-zinc-400 truncate">
                          Surveyed alignments • 4 lines & 69 stations
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onFocusLayer("metro");
                        }}
                        title="Focus on Namma Metro Viaducts"
                        className="p-1 text-zinc-400 hover:text-white hover:bg-zinc-700/60 rounded transition"
                      >
                        <Navigation2 className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="checkbox"
                        checked={layers.metro}
                        onChange={() => onToggleLayer("metro")}
                        className="rounded accent-zinc-300 w-4 h-4 cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* 3D Flyovers & Expressways Toggle */}
                  <div className="flex items-center justify-between p-2.5 rounded-md bg-[#222226] hover:bg-[#28282e] border border-[#2d2d33] transition group">
                    <div
                      onClick={() => onToggleLayer("flyovers")}
                      className="flex items-center gap-2.5 min-w-0 flex-1 mr-2 cursor-pointer"
                    >
                      <Route className="w-4 h-4 text-orange-400 shrink-0" />
                      <div className="min-w-0 flex-1 overflow-hidden">
                        <div className="font-medium text-zinc-200 truncate">3D Elevated Flyovers</div>
                        <div className="text-[10px] text-zinc-400 truncate">
                          Electronic City (10km), Hebbal, Silk Board
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onFocusLayer("flyovers");
                        }}
                        title="Focus on 3D Elevated Flyovers"
                        className="p-1 text-zinc-400 hover:text-white hover:bg-zinc-700/60 rounded transition"
                      >
                        <Navigation2 className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="checkbox"
                        checked={layers.flyovers}
                        onChange={() => onToggleLayer("flyovers")}
                        className="rounded accent-zinc-300 w-4 h-4 cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Surface Roads Toggle */}
                  <div className="flex items-center justify-between p-2.5 rounded-md bg-[#222226] hover:bg-[#28282e] border border-[#2d2d33] transition group">
                    <div
                      onClick={() => onToggleLayer("roads")}
                      className="flex items-center gap-2.5 min-w-0 flex-1 mr-2 cursor-pointer"
                    >
                      <Route className="w-4 h-4 text-amber-500 shrink-0" />
                      <div className="min-w-0 flex-1 overflow-hidden">
                        <div className="font-medium text-zinc-200 truncate">Roads & Arterials</div>
                        <div className="text-[10px] text-zinc-400 truncate">1,251 arterial corridors from Overture Maps</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onFocusLayer("roads");
                        }}
                        title="Focus on Bengaluru Road Networks"
                        className="p-1 text-zinc-400 hover:text-white hover:bg-zinc-700/60 rounded transition"
                      >
                        <Navigation2 className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="checkbox"
                        checked={layers.roads}
                        onChange={() => onToggleLayer("roads")}
                        className="rounded accent-zinc-300 w-4 h-4 cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Parks & Urban Green Spaces Toggle (Overture Maps) */}
                  <div className="flex items-center justify-between p-2.5 rounded-md bg-[#222226] hover:bg-[#28282e] border border-[#2d2d33] transition group">
                    <div
                      onClick={() => onToggleLayer("parks")}
                      className="flex items-center gap-2.5 min-w-0 flex-1 mr-2 cursor-pointer"
                    >
                      <Trees className="w-4 h-4 text-emerald-400 shrink-0" />
                      <div className="min-w-0 flex-1 overflow-hidden">
                        <div className="font-medium text-zinc-200 truncate">Parks & Green Spaces</div>
                        <div className="text-[10px] text-zinc-400 truncate">
                          1,783 parks from Overture Maps
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onFocusLayer("parks");
                        }}
                        title="Focus on Cubbon Park & Botanical Gardens"
                        className="p-1 text-zinc-400 hover:text-white hover:bg-zinc-700/60 rounded transition"
                      >
                        <Navigation2 className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="checkbox"
                        checked={layers.parks}
                        onChange={() => onToggleLayer("parks")}
                        className="rounded accent-zinc-300 w-4 h-4 cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Lakes & Water Bodies */}
                  <div className="flex items-center justify-between p-2.5 rounded-md bg-[#222226] hover:bg-[#28282e] border border-[#2d2d33] transition group">
                    <div
                      onClick={() => onToggleLayer("lakes")}
                      className="flex items-center gap-2.5 min-w-0 flex-1 mr-2 cursor-pointer"
                    >
                      <Droplets className="w-4 h-4 text-sky-400 shrink-0" />
                      <div className="min-w-0 flex-1 overflow-hidden">
                        <div className="font-medium text-zinc-200 truncate">Lakes & Hydro Bodies</div>
                        <div className="text-[10px] text-zinc-400 truncate">2,124 hydrographic lakes & reservoirs</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onFocusLayer("lakes");
                        }}
                        title="Focus on Bengaluru Lakes"
                        className="p-1 text-zinc-400 hover:text-white hover:bg-zinc-700/60 rounded transition"
                      >
                        <Navigation2 className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="checkbox"
                        checked={layers.lakes}
                        onChange={() => onToggleLayer("lakes")}
                        className="rounded accent-zinc-300 w-4 h-4 cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Stormwater Drains */}
                  <div className="flex items-center justify-between p-2.5 rounded-md bg-[#222226] hover:bg-[#28282e] border border-[#2d2d33] transition group">
                    <div
                      onClick={() => onToggleLayer("drains")}
                      className="flex items-center gap-2.5 min-w-0 flex-1 mr-2 cursor-pointer"
                    >
                      <Network className="w-4 h-4 text-cyan-400 shrink-0" />
                      <div className="min-w-0 flex-1 overflow-hidden">
                        <div className="font-medium text-zinc-200 truncate">Stormwater Drains (Rajakaluves)</div>
                        <div className="text-[10px] text-zinc-400 truncate">K-C Valley, Hebbal & Vrishabhavathi</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onFocusLayer("drains");
                        }}
                        title="Focus on Rajakaluve Networks"
                        className="p-1 text-zinc-400 hover:text-white hover:bg-zinc-700/60 rounded transition"
                      >
                        <Navigation2 className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="checkbox"
                        checked={layers.drains}
                        onChange={() => onToggleLayer("drains")}
                        className="rounded accent-zinc-300 w-4 h-4 cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* BBMP Municipal Wards (K-GIS / Govt of Karnataka) */}
                  <div className="flex items-center justify-between p-2.5 rounded-md bg-[#222226] hover:bg-[#28282e] border border-indigo-500/30 transition group">
                    <div
                      onClick={() => onToggleLayer("wards")}
                      className="flex items-center gap-2.5 min-w-0 flex-1 mr-2 cursor-pointer"
                    >
                      <Landmark className="w-4 h-4 text-indigo-400 shrink-0" />
                      <div className="min-w-0 flex-1 overflow-hidden">
                        <div className="flex items-center gap-1.5">
                          <span className="font-medium text-zinc-100 truncate">BBMP Municipal Wards</span>
                          <span className="text-[9px] px-1.5 py-0.2 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-mono">243</span>
                        </div>
                        <div className="text-[10px] text-zinc-400 truncate">Official Karnataka K-GIS Wards</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onFocusLayer("wards");
                        }}
                        title="Focus on BBMP Administrative Wards"
                        className="p-1 text-zinc-400 hover:text-white hover:bg-zinc-700/60 rounded transition"
                      >
                        <Navigation2 className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="checkbox"
                        checked={layers.wards}
                        onChange={() => onToggleLayer("wards")}
                        className="rounded accent-indigo-500 w-4 h-4 cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* 3D Terrain */}
                  <div className="flex items-center justify-between p-2.5 rounded-md bg-[#222226] hover:bg-[#28282e] border border-[#2d2d33] transition group">
                    <div
                      onClick={() => onToggleLayer("terrain")}
                      className="flex items-center gap-2.5 min-w-0 flex-1 mr-2 cursor-pointer"
                    >
                      <Mountain className="w-4 h-4 text-emerald-400 shrink-0" />
                      <div className="min-w-0 flex-1 overflow-hidden">
                        <div className="font-medium text-zinc-200 truncate">3D Topography Elevation</div>
                        <div className="text-[10px] text-zinc-400 truncate">
                          ~920m Bengaluru Plateau Model
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onFocusLayer("terrain");
                        }}
                        title="Focus on Bengaluru Topography"
                        className="p-1 text-zinc-400 hover:text-white hover:bg-zinc-700/60 rounded transition"
                      >
                        <Navigation2 className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="checkbox"
                        checked={layers.terrain}
                        onChange={() => onToggleLayer("terrain")}
                        className="rounded accent-zinc-300 w-4 h-4 cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Digital Twin Shading & Visual Mode */}
              <div className="pt-2 border-t border-[#2d2d33]">
                <span className="text-[11px] font-medium text-zinc-400 uppercase tracking-wider block mb-2">
                  Digital Twin Shader Mode
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    onClick={() => onSwitchTwinStyle("architectural")}
                    className={`p-1.5 rounded border text-left transition ${
                      twinStyle === "architectural"
                        ? "bg-zinc-800 border-zinc-200 text-zinc-100 ring-1 ring-zinc-400/40"
                        : "bg-[#222226] border-[#2d2d33] text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    <div className="font-medium text-[11px] text-zinc-100 truncate">Architectural</div>
                    <div className="text-[9px] text-zinc-400 truncate">Floor Slabs</div>
                  </button>

                  <button
                    onClick={() => onSwitchTwinStyle("height-coded")}
                    className={`p-1.5 rounded border text-left transition ${
                      twinStyle === "height-coded"
                        ? "bg-zinc-800 border-emerald-400 text-zinc-100 ring-1 ring-emerald-400/40"
                        : "bg-[#222226] border-[#2d2d33] text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    <div className="font-medium text-[11px] text-emerald-400 truncate">Height Heatmap</div>
                    <div className="text-[9px] text-zinc-400 truncate">Zoning Density</div>
                  </button>

                  <button
                    onClick={() => onSwitchTwinStyle("cyber-dark")}
                    className={`p-1.5 rounded border text-left transition ${
                      twinStyle === "cyber-dark"
                        ? "bg-zinc-800 border-cyan-400 text-zinc-100 ring-1 ring-cyan-400/40"
                        : "bg-[#222226] border-[#2d2d33] text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    <div className="font-medium text-[11px] text-cyan-400 truncate">Cyber Dark</div>
                    <div className="text-[9px] text-zinc-400 truncate">Neon Lines</div>
                  </button>
                </div>
              </div>

              {/* Base Map Style */}
              <div className="pt-2 border-t border-[#2d2d33]">
                <span className="text-[11px] font-medium text-zinc-400 uppercase tracking-wider block mb-2">
                  Base Map Cartography
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    onClick={() => onChangeBaseMap("google-streets")}
                    className={`p-1.5 rounded border text-left transition ${
                      baseMap === "google-streets"
                        ? "bg-zinc-800 border-zinc-300 text-zinc-100 ring-1 ring-zinc-300/40"
                        : "bg-[#222226] border-[#2d2d33] text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    <div className="font-medium text-[11px] truncate">Google Streets</div>
                    <div className="text-[9px] text-zinc-400 truncate">All Roads & Lanes</div>
                  </button>

                  <button
                    onClick={() => onChangeBaseMap("google-hybrid")}
                    className={`p-1.5 rounded border text-left transition ${
                      baseMap === "google-hybrid"
                        ? "bg-zinc-800 border-zinc-300 text-zinc-100 ring-1 ring-zinc-300/40"
                        : "bg-[#222226] border-[#2d2d33] text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    <div className="font-medium text-[11px] truncate">Google Hybrid</div>
                    <div className="text-[9px] text-zinc-400 truncate">Satellite + Roads</div>
                  </button>

                  <button
                    onClick={() => onChangeBaseMap("osm")}
                    className={`p-1.5 rounded border text-left transition ${
                      baseMap === "osm"
                        ? "bg-zinc-800 border-zinc-300 text-zinc-100 ring-1 ring-zinc-300/40"
                        : "bg-[#222226] border-[#2d2d33] text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    <div className="font-medium text-[11px] truncate">OpenStreetMap</div>
                    <div className="text-[9px] text-zinc-400 truncate">OSM Global Tiles</div>
                  </button>

                  <button
                    onClick={() => onChangeBaseMap("dark")}
                    className={`p-1.5 rounded border text-left transition ${
                      baseMap === "dark"
                        ? "bg-zinc-800 border-zinc-300 text-zinc-100 ring-1 ring-zinc-300/40"
                        : "bg-[#222226] border-[#2d2d33] text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    <div className="font-medium text-[11px] truncate">Dark Twin</div>
                    <div className="text-[9px] text-zinc-400 truncate">High Contrast</div>
                  </button>
                </div>
              </div>

              {/* 3D Mesh Engine */}
              <div className="pt-2 border-t border-[#2d2d33]">
                <span className="text-[11px] font-medium text-zinc-400 uppercase tracking-wider block mb-2">
                  3D City Mesh Engine
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => onSwitchMeshSource("osm")}
                    className={`p-2 rounded border text-left transition ${
                      meshSource === "osm"
                        ? "bg-zinc-800 border-zinc-400 text-zinc-100"
                        : "bg-[#222226] border-[#2d2d33] text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    <div className="font-medium text-xs">Cesium OSM 3D</div>
                    <div className="text-[10px] text-zinc-400">Complete Bengaluru Cadastre</div>
                  </button>

                  <button
                    onClick={() => onSwitchMeshSource("google")}
                    className={`p-2 rounded border text-left transition ${
                      meshSource === "google"
                        ? "bg-zinc-800 border-zinc-400 text-zinc-100"
                        : "bg-[#222226] border-[#2d2d33] text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    <div className="font-medium text-xs">Google 3D Tiles</div>
                    <div className="text-[10px] text-zinc-400">Google Earth Engine</div>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB: BUILD & PLAN / LAND DUE DILIGENCE */}
          {activeTab === "build" && (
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
          )}

          {/* TAB: GIS IMPORT */}
          {activeTab === "import" && (
            <div className="space-y-4">
              <div>
                <span className="text-[11px] font-medium text-zinc-400 uppercase tracking-wider block mb-2">
                  Import Spatial Data
                </span>
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-lg p-5 text-center cursor-pointer transition ${
                    isDragging
                      ? "border-emerald-500 bg-emerald-950/20 text-emerald-300"
                      : "border-[#333338] hover:border-zinc-500 bg-[#202024] text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  <Upload className="w-6 h-6 mx-auto mb-2 text-zinc-400" />
                  <p className="font-medium text-xs text-zinc-200">
                    Click or drag & drop GIS file
                  </p>
                  <p className="text-[10px] text-zinc-500 mt-1">
                    Supports .geojson, .json, .kml, .kmz
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".geojson,.json,.kml,.kmz"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </div>
              </div>

              {/* Sample Datasets */}
              <div className="pt-2 border-t border-[#2d2d33]">
                <span className="text-[11px] font-medium text-zinc-400 uppercase tracking-wider block mb-2">
                  Sample Bengaluru GIS Layers
                </span>
                <div className="space-y-1.5">
                  <button
                    onClick={() => onLoadSample("geojson")}
                    className="w-full flex items-center justify-between p-2 rounded bg-[#222226] hover:bg-[#2a2a30] border border-[#2d2d33] text-left transition"
                  >
                    <div className="flex items-center gap-2">
                      <FileCode className="w-3.5 h-3.5 text-emerald-400" />
                      <div>
                        <div className="font-medium text-zinc-200">Bengaluru Tech Parks</div>
                        <div className="text-[10px] text-zinc-400">GeoJSON polygons with heights</div>
                      </div>
                    </div>
                    <span className="text-[10px] text-emerald-400 font-medium">Load</span>
                  </button>

                  <button
                    onClick={() => onLoadSample("kml")}
                    className="w-full flex items-center justify-between p-2 rounded bg-[#222226] hover:bg-[#2a2a30] border border-[#2d2d33] text-left transition"
                  >
                    <div className="flex items-center gap-2">
                      <FileCode className="w-3.5 h-3.5 text-purple-400" />
                      <div>
                        <div className="font-medium text-zinc-200">Namma Metro Purple Line</div>
                        <div className="text-[10px] text-zinc-400">KML vector alignment</div>
                      </div>
                    </div>
                    <span className="text-[10px] text-purple-400 font-medium">Load</span>
                  </button>
                </div>
              </div>

              {/* Imported Layers List */}
              {importedLayers.length > 0 && (
                <div className="pt-2 border-t border-[#2d2d33]">
                  <span className="text-[11px] font-medium text-zinc-400 uppercase tracking-wider block mb-2">
                    Active Imported Layers ({importedLayers.length})
                  </span>
                  <div className="space-y-1.5">
                    {importedLayers.map((layer) => (
                      <div
                        key={layer.id}
                        className="flex items-center justify-between p-2 rounded bg-[#222226] border border-[#2d2d33]"
                      >
                        <div className="min-w-0 flex-1 mr-2">
                          <div className="font-medium text-zinc-200 truncate">{layer.name}</div>
                          <div className="text-[10px] text-zinc-400 uppercase">
                            {layer.type} • {layer.featureCount} features
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => onFlyToImportedLayer(layer)}
                            title="Fly to layer"
                            className="p-1 text-zinc-400 hover:text-white rounded hover:bg-zinc-700/60 transition"
                          >
                            <Navigation2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onToggleImportedLayer(layer.id)}
                            title={layer.visible ? "Hide layer" : "Show layer"}
                            className="p-1 text-zinc-400 hover:text-white rounded hover:bg-zinc-700/60 transition"
                          >
                            {layer.visible ? (
                              <Eye className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <EyeOff className="w-3.5 h-3.5 text-zinc-500" />
                            )}
                          </button>
                          <button
                            onClick={() => onRemoveImportedLayer(layer.id)}
                            title="Remove layer"
                            className="p-1 text-zinc-400 hover:text-red-400 rounded hover:bg-zinc-700/60 transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB: KEY HUBS & TELEPORT */}
          {activeTab === "places" && (
            <div className="space-y-3">
              <span className="text-[11px] font-medium text-zinc-400 uppercase tracking-wider block">
                Key Bengaluru 3D Infrastructure Hubs
              </span>
              <div className="space-y-1.5">
                {BENGALURU_LOCATIONS.map((loc) => (
                  <button
                    key={loc.name}
                    onClick={() => onSelectLocation(loc.lat, loc.lon, loc.height, loc.pitch, loc.heading)}
                    className="w-full flex items-center justify-between p-2 rounded bg-[#222226] hover:bg-[#28282e] border border-[#2d2d33] text-left transition group"
                  >
                    <div className="min-w-0 flex-1 mr-2">
                      <div className="font-medium text-zinc-200 group-hover:text-white truncate">
                        {loc.name}
                      </div>
                      <div className="text-[10px] text-zinc-400 truncate">
                        {loc.category} • {loc.description}
                      </div>
                    </div>
                    <Navigation2 className="w-3.5 h-3.5 text-zinc-500 group-hover:text-sky-400 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer: Cesium Ion status & Token modal trigger */}
        <div className="p-3 border-t border-[#2d2d33] bg-[#141416] flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span
              className={`w-2 h-2 rounded-full ${
                hasIonToken ? "bg-emerald-400" : "bg-amber-400"
              }`}
            />
            <span className="text-[11px] text-zinc-400">
              {hasIonToken ? "Cesium 3D Engine Active" : "Default Evaluation Mode"}
            </span>
          </div>
          <button
            onClick={onOpenTokenModal}
            className="flex items-center gap-1 text-[11px] text-zinc-400 hover:text-white px-2 py-1 rounded bg-[#222226] hover:bg-zinc-800 border border-[#2d2d33] transition"
          >
            <Key className="w-3 h-3" />
            Token
          </button>
        </div>
      </aside>
    </>
  );
}
