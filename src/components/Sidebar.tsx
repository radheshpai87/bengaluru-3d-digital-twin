"use client";

import React, { useRef, useState } from "react";
import {
  Building2,
  Route,
  Droplets,
  Network,
  Mountain,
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
import { LayerState, BaseMapStyle, ImportedLayer, Mesh3DSource, BuildingTextureMode } from "@/types/map";
import { BENGALURU_LOCATIONS } from "@/data/bengaluru-locations";

interface SidebarProps {
  layers: LayerState;
  onToggleLayer: (layer: keyof LayerState) => void;
  onFocusLayer: (layer: keyof LayerState) => void;
  baseMap: BaseMapStyle;
  onChangeBaseMap: (style: BaseMapStyle) => void;
  meshSource: Mesh3DSource;
  onSwitchMeshSource: (source: Mesh3DSource) => void;
  buildingTextureMode: BuildingTextureMode;
  onSwitchBuildingTextureMode: (mode: BuildingTextureMode) => void;
  importedLayers: ImportedLayer[];
  onToggleImportedLayer: (id: string) => void;
  onRemoveImportedLayer: (id: string) => void;
  onFlyToImportedLayer: (layer: ImportedLayer) => void;
  onFileUpload: (file: File) => void;
  onLoadSample: (type: "geojson" | "kml") => void;
  onSelectLocation: (lat: number, lon: number, height?: number, pitch?: number, heading?: number) => void;
  onOpenTokenModal: () => void;
  hasIonToken: boolean;
}

export default function Sidebar({
  layers,
  onToggleLayer,
  onFocusLayer,
  baseMap,
  onChangeBaseMap,
  meshSource,
  onSwitchMeshSource,
  buildingTextureMode,
  onSwitchBuildingTextureMode,
  importedLayers,
  onToggleImportedLayer,
  onRemoveImportedLayer,
  onFlyToImportedLayer,
  onFileUpload,
  onLoadSample,
  onSelectLocation,
  onOpenTokenModal,
  hasIonToken
}: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState<"layers" | "import" | "places">("layers");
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
              12.9716° N, 77.5946° E • Urban GIS Map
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
        <div className="flex border-b border-[#2d2d33] bg-[#141416] text-xs">
          <button
            onClick={() => setActiveTab("layers")}
            className={`flex-1 py-2 text-center font-medium border-b-2 transition ${
              activeTab === "layers"
                ? "border-zinc-200 text-zinc-100 bg-zinc-800/40"
                : "border-transparent text-zinc-400 hover:text-zinc-200"
            }`}
          >
            GIS Layers
          </button>
          <button
            onClick={() => setActiveTab("import")}
            className={`flex-1 py-2 text-center font-medium border-b-2 transition ${
              activeTab === "import"
                ? "border-zinc-200 text-zinc-100 bg-zinc-800/40"
                : "border-transparent text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Import Data {importedLayers.length > 0 && `(${importedLayers.length})`}
          </button>
          <button
            onClick={() => setActiveTab("places")}
            className={`flex-1 py-2 text-center font-medium border-b-2 transition ${
              activeTab === "places"
                ? "border-zinc-200 text-zinc-100 bg-zinc-800/40"
                : "border-transparent text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Places
          </button>
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-4 text-xs">
          {/* TAB: LAYERS */}
          {activeTab === "layers" && (
            <div className="space-y-4">
              <div>
                <span className="text-[11px] font-medium text-zinc-400 uppercase tracking-wider block mb-2">
                  Urban Infrastructure Layers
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
                          {hasIonToken ? "Cesium OSM 3D & CBD Landmarks" : "3D CBD Structures & Landmarks"}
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

                  {/* Roads Toggle */}
                  <div className="flex items-center justify-between p-2.5 rounded-md bg-[#222226] hover:bg-[#28282e] border border-[#2d2d33] transition group">
                    <div
                      onClick={() => onToggleLayer("roads")}
                      className="flex items-center gap-2.5 min-w-0 flex-1 mr-2 cursor-pointer"
                    >
                      <Route className="w-4 h-4 text-orange-400 shrink-0" />
                      <div className="min-w-0 flex-1 overflow-hidden">
                        <div className="font-medium text-zinc-200 truncate">Roads & Arterials</div>
                        <div className="text-[10px] text-zinc-400 truncate">ORR, Hosur corridor, Airport NH44</div>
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

                  {/* Lakes & Water Bodies */}
                  <div className="flex items-center justify-between p-2.5 rounded-md bg-[#222226] hover:bg-[#28282e] border border-[#2d2d33] transition group">
                    <div
                      onClick={() => onToggleLayer("lakes")}
                      className="flex items-center gap-2.5 min-w-0 flex-1 mr-2 cursor-pointer"
                    >
                      <Droplets className="w-4 h-4 text-sky-400 shrink-0" />
                      <div className="min-w-0 flex-1 overflow-hidden">
                        <div className="font-medium text-zinc-200 truncate">Lakes & Water Bodies</div>
                        <div className="text-[10px] text-zinc-400 truncate">Ulsoor, Bellandur, Sankey, Hebbal</div>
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
                        <div className="font-medium text-zinc-200 truncate">Stormwater Drains</div>
                        <div className="text-[10px] text-zinc-400 truncate">Rajakaluve network & flood valleys</div>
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

                  {/* 3D Terrain */}
                  <div className="flex items-center justify-between p-2.5 rounded-md bg-[#222226] hover:bg-[#28282e] border border-[#2d2d33] transition group">
                    <div
                      onClick={() => onToggleLayer("terrain")}
                      className="flex items-center gap-2.5 min-w-0 flex-1 mr-2 cursor-pointer"
                    >
                      <Mountain className="w-4 h-4 text-emerald-400 shrink-0" />
                      <div className="min-w-0 flex-1 overflow-hidden">
                        <div className="font-medium text-zinc-200 truncate">3D Terrain Elevation</div>
                        <div className="text-[10px] text-zinc-400 truncate">
                          {hasIonToken ? "Cesium World Elevation Model" : "Topographic Elevation"}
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

              {/* Base Map Style */}
              <div className="pt-2 border-t border-[#2d2d33]">
                <span className="text-[11px] font-medium text-zinc-400 uppercase tracking-wider block mb-2">
                  Base Map Imagery
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => onChangeBaseMap("osm")}
                    className={`p-2 rounded border text-left transition ${
                      baseMap === "osm"
                        ? "bg-zinc-800 border-zinc-400 text-zinc-100"
                        : "bg-[#222226] border-[#2d2d33] text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    <div className="font-medium text-xs">OpenStreetMap</div>
                    <div className="text-[10px] text-zinc-400">Standard Street Vector</div>
                  </button>

                  <button
                    onClick={() => onChangeBaseMap("aerial")}
                    className={`p-2 rounded border text-left transition ${
                      baseMap === "aerial"
                        ? "bg-zinc-800 border-zinc-400 text-zinc-100"
                        : "bg-[#222226] border-[#2d2d33] text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    <div className="font-medium text-xs">Satellite Aerial</div>
                    <div className="text-[10px] text-zinc-400">High-Res Satellite</div>
                  </button>
                </div>
              </div>

              {/* 3D Mesh Source */}
              <div className="pt-2 border-t border-[#2d2d33]">
                <span className="text-[11px] font-medium text-zinc-400 uppercase tracking-wider block mb-2">
                  3D Mesh Source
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
                    <div className="text-[10px] text-zinc-400">Complete Bengaluru 3D</div>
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
                <p className="text-[10px] text-zinc-500 mt-1.5 leading-relaxed">
                  Google 3D Tiles uses Google Earth global photogrammetry. Cesium OSM 3D provides building footprints & heights for all of Bengaluru.
                </p>
              </div>

              {/* 3D Model Texture & Extrusion Mode */}
              <div className="pt-2 border-t border-[#2d2d33]">
                <span className="text-[11px] font-medium text-zinc-400 uppercase tracking-wider block mb-2">
                  3D Building Texturing
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    onClick={() => onSwitchBuildingTextureMode("satellite")}
                    className={`p-1.5 rounded border text-left transition ${
                      buildingTextureMode === "satellite"
                        ? "bg-zinc-800 border-emerald-400 text-zinc-100 ring-1 ring-emerald-400/40"
                        : "bg-[#222226] border-[#2d2d33] text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    <div className="font-medium text-[11px] text-emerald-400 truncate">Satellite Extruded</div>
                    <div className="text-[9px] text-zinc-400 truncate">Actual Aerial Photo</div>
                  </button>

                  <button
                    onClick={() => onSwitchBuildingTextureMode("pbr")}
                    className={`p-1.5 rounded border text-left transition ${
                      buildingTextureMode === "pbr"
                        ? "bg-zinc-800 border-zinc-400 text-zinc-100"
                        : "bg-[#222226] border-[#2d2d33] text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    <div className="font-medium text-[11px] truncate">PBR Glass</div>
                    <div className="text-[9px] text-zinc-400 truncate">Architectural</div>
                  </button>

                  <button
                    onClick={() => onSwitchBuildingTextureMode("clean")}
                    className={`p-1.5 rounded border text-left transition ${
                      buildingTextureMode === "clean"
                        ? "bg-zinc-800 border-zinc-400 text-zinc-100"
                        : "bg-[#222226] border-[#2d2d33] text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    <div className="font-medium text-[11px] truncate">Neutral</div>
                    <div className="text-[9px] text-zinc-400 truncate">GIS Solids</div>
                  </button>
                </div>
                <p className="text-[10px] text-zinc-400 mt-1.5 leading-relaxed">
                  <strong>Satellite Extruded</strong> projects the actual high-resolution satellite orthophoto directly onto the 3D model roofs and extruded facades.
                </p>
              </div>
            </div>
          )}

          {/* TAB: IMPORT DATA */}
          {activeTab === "import" && (
            <div className="space-y-4">
              <div>
                <span className="text-[11px] font-medium text-zinc-400 uppercase tracking-wider block mb-2">
                  Import GIS Datasets
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".geojson,.json,.kml,.kmz"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border border-dashed rounded-lg p-5 text-center cursor-pointer transition ${
                    isDragging
                      ? "border-emerald-400 bg-emerald-950/20"
                      : "border-zinc-700 hover:border-zinc-500 bg-[#222226]/50"
                  }`}
                >
                  <Upload className="w-6 h-6 mx-auto mb-2 text-zinc-400" />
                  <p className="font-medium text-zinc-200 mb-1">
                    Click to upload or drag & drop
                  </p>
                  <p className="text-[10px] text-zinc-400">
                    Supports GeoJSON, JSON, KML, and KMZ
                  </p>
                </div>
              </div>

              {/* Sample files */}
              <div>
                <span className="text-[11px] font-medium text-zinc-400 uppercase tracking-wider block mb-1.5">
                  Pre-configured Test Files
                </span>
                <div className="space-y-1.5">
                  <button
                    onClick={() => onLoadSample("geojson")}
                    className="w-full flex items-center justify-between px-3 py-2 bg-[#222226] hover:bg-[#28282e] border border-[#2d2d33] rounded text-left transition"
                  >
                    <div className="flex items-center gap-2">
                      <FileCode className="w-3.5 h-3.5 text-blue-400" />
                      <span className="text-zinc-200">Load Tech Parks (.geojson)</span>
                    </div>
                    <span className="text-[10px] text-zinc-400 font-mono">Sample</span>
                  </button>
                  <button
                    onClick={() => onLoadSample("kml")}
                    className="w-full flex items-center justify-between px-3 py-2 bg-[#222226] hover:bg-[#28282e] border border-[#2d2d33] rounded text-left transition"
                  >
                    <div className="flex items-center gap-2">
                      <FileCode className="w-3.5 h-3.5 text-purple-400" />
                      <span className="text-zinc-200">Load Namma Metro Line (.kml)</span>
                    </div>
                    <span className="text-[10px] text-zinc-400 font-mono">Sample</span>
                  </button>
                </div>
              </div>

              {/* Imported Layers List */}
              {importedLayers.length > 0 && (
                <div>
                  <span className="text-[11px] font-medium text-zinc-400 uppercase tracking-wider block mb-2">
                    Active Imported Layers ({importedLayers.length})
                  </span>
                  <div className="space-y-1.5">
                    {importedLayers.map((layer) => (
                      <div
                        key={layer.id}
                        className="flex items-center justify-between p-2 rounded bg-[#222226] border border-[#2d2d33]"
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <button
                            onClick={() => onToggleImportedLayer(layer.id)}
                            className="text-zinc-400 hover:text-white"
                            title={layer.visible ? "Hide layer" : "Show layer"}
                          >
                            {layer.visible ? (
                              <Eye className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <EyeOff className="w-3.5 h-3.5 text-zinc-600" />
                            )}
                          </button>
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-medium text-zinc-200">
                              {layer.name}
                            </div>
                            <div className="text-[10px] text-zinc-400">
                              {layer.type.toUpperCase()} • {layer.featureCount} features
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 ml-2">
                          <button
                            onClick={() => onFlyToImportedLayer(layer)}
                            className="p-1 text-zinc-400 hover:text-white hover:bg-zinc-700 rounded"
                            title="Fly to layer"
                          >
                            <Navigation2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onRemoveImportedLayer(layer.id)}
                            className="p-1 text-zinc-400 hover:text-red-400 hover:bg-zinc-700 rounded"
                            title="Remove layer"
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

          {/* TAB: PLACES */}
          {activeTab === "places" && (
            <div className="space-y-2">
              <span className="text-[11px] font-medium text-zinc-400 uppercase tracking-wider block mb-1">
                Bengaluru Fly-To Coordinates
              </span>
              <div className="space-y-1">
                {BENGALURU_LOCATIONS.map((loc) => (
                  <button
                    key={loc.name}
                    onClick={() =>
                      onSelectLocation(loc.lat, loc.lon, loc.height, loc.pitch, loc.heading)
                    }
                    className="w-full text-left p-2 rounded hover:bg-[#222226] border border-transparent hover:border-[#2d2d33] transition"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-zinc-200 truncate">{loc.name}</span>
                      <span className="text-[9px] text-zinc-500 uppercase px-1 border border-zinc-700 rounded">
                        {loc.category}
                      </span>
                    </div>
                    <p className="text-[10px] text-zinc-400 truncate mt-0.5">
                      {loc.description}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer / Cesium Token Info */}
        <div className="p-3 border-t border-[#2d2d33] bg-[#141416] flex items-center justify-between text-[11px]">
          <button
            onClick={onOpenTokenModal}
            className="flex items-center gap-1.5 text-zinc-400 hover:text-zinc-200 transition"
          >
            <Key className="w-3.5 h-3.5" />
            <span>Cesium Ion: {hasIonToken ? "Active" : "Not configured"}</span>
          </button>
          <span className="text-zinc-600 font-mono">v1.0</span>
        </div>
      </aside>
    </>
  );
}
