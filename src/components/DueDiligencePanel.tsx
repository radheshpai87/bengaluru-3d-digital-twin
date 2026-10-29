"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  ShieldAlert,
  ShieldCheck,
  Building,
  Compass,
  FileText,
  ExternalLink,
  MapPin,
  AlertTriangle,
  Info,
  Droplets,
  Loader2,
  PenTool,
  RotateCcw,
  CheckCircle2,
  Trash2,
  Layers
} from "lucide-react";
import { BuildingConfig, SiteEvaluationResult } from "@/types/due-diligence";
import { evaluateSite, createRectangularCorners } from "@/utils/land-due-diligence";

interface DueDiligencePanelProps {
  currentLat: number;
  currentLon: number;
  currentElevation?: number;
  isPickingLocation: boolean;
  onTogglePickLocation: () => void;
  onSelectSite: (lat: number, lon: number) => void;
  onPreview3DBuilding: (config: BuildingConfig, lat: number, lon: number, result: SiteEvaluationResult) => void;
  onClear3DBuilding: () => void;
  // 4-Point Drawing Props
  isDrawingPlot?: boolean;
  plotCorners?: [number, number][]; // [lon, lat][]
  onToggleDrawPlot?: () => void;
  onClearPlotCorners?: () => void;
  onUndoPlotCorner?: () => void;
  onSetCustomCorners?: (corners: [number, number][]) => void;
}

const PRESET_LOCALITIES = [
  { name: "MG Road (Ward 181 - Shantala Nagar)", lat: 12.9740, lon: 77.6078 },
  { name: "Koramangala 4th Block (Ward 186)", lat: 12.9346, lon: 77.6278 },
  { name: "Indiranagar 100ft Rd (Ward 178 - Domlur)", lat: 12.9637, lon: 77.6362 },
  { name: "Whitefield ITPB Zone (Ward 110)", lat: 12.9700, lon: 77.7330 },
  { name: "HSR Layout Sector 1 (Ward 232)", lat: 12.8904, lon: 77.6432 },
  { name: "Bellandur Catchment (Ward 150)", lat: 12.9348, lon: 77.6664 },
  { name: "Hebbal Ring Road (Ward 32)", lat: 13.0350, lon: 77.5920 },
  { name: "Yelahanka Satellite Town (Ward 5)", lat: 13.0980, lon: 77.5862 }
];

export default function DueDiligencePanel({
  currentLat,
  currentLon,
  currentElevation = 920,
  isPickingLocation,
  onTogglePickLocation,
  onSelectSite,
  onPreview3DBuilding,
  onClear3DBuilding,
  isDrawingPlot = false,
  plotCorners = [],
  onToggleDrawPlot = () => {},
  onClearPlotCorners = () => {},
  onUndoPlotCorner = () => {},
  onSetCustomCorners = () => {}
}: DueDiligencePanelProps) {
  const [selectedLat, setSelectedLat] = useState<number>(currentLat);
  const [selectedLon, setSelectedLon] = useState<number>(currentLon);
  const [evaluation, setEvaluation] = useState<SiteEvaluationResult | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<"feasibility" | "checks" | "sources">("feasibility");
  const [isPreviewActive, setIsPreviewActive] = useState<boolean>(false);
  const isPreviewActiveRef = useRef(isPreviewActive);
  useEffect(() => {
    isPreviewActiveRef.current = isPreviewActive;
  }, [isPreviewActive]);

  const onPreviewRef = useRef(onPreview3DBuilding);
  useEffect(() => {
    onPreviewRef.current = onPreview3DBuilding;
  }, [onPreview3DBuilding]);

  const [config, setConfig] = useState<BuildingConfig>({
    roadWidthM: 9.0,
    floors: 3,
    buildingType: "residential",
    customCorners: plotCorners.length >= 3 ? plotCorners : undefined
  });

  // Keep config in sync with plotCorners
  useEffect(() => {
    if (plotCorners.length >= 3) {
      setConfig((prev) => ({
        ...prev,
        customCorners: plotCorners
      }));
    } else {
      setConfig((prev) => ({
        ...prev,
        customCorners: undefined
      }));
    }
  }, [plotCorners]);

  // Re-evaluate whenever site coordinates or building config changes
  useEffect(() => {
    let active = true;
    async function runEval() {
      setLoading(true);
      try {
        const res = await evaluateSite(selectedLat, selectedLon, currentElevation, config);
        if (active) {
          setEvaluation(res);
          if (isPreviewActiveRef.current) {
            onPreviewRef.current(config, res.lat, res.lon, res);
          }
        }
      } catch (e) {
        console.warn("Evaluation failed:", e);
      } finally {
        if (active) setLoading(false);
      }
    }
    runEval();
    return () => {
      active = false;
    };
  }, [selectedLat, selectedLon, currentElevation, config]);

  // Update selected site when parent coordinates change (e.g. user clicked on map)
  useEffect(() => {
    setSelectedLat(currentLat);
    setSelectedLon(currentLon);
  }, [currentLat, currentLon]);

  const handleSelectLocality = (lat: number, lon: number) => {
    setSelectedLat(lat);
    setSelectedLon(lon);
    onSelectSite(lat, lon);
  };

  const handleTogglePreview = () => {
    if (isPreviewActive) {
      setIsPreviewActive(false);
      onClear3DBuilding();
    } else {
      if (evaluation) {
        setIsPreviewActive(true);
        onPreview3DBuilding(config, evaluation.lat, evaluation.lon, evaluation);
      }
    }
  };

  const cornerLabels = [
    { key: "A", title: "Corner A (Front-Left)" },
    { key: "B", title: "Corner B (Front-Right)" },
    { key: "C", title: "Corner C (Rear-Right)" },
    { key: "D", title: "Corner D (Rear-Left)" }
  ];

  const has4Corners = plotCorners.length === 4;

  return (
    <div className="space-y-4 text-xs select-none">
      {/* Site Location Selector */}
      <div className="bg-[#222226] border border-[#2d2d33] rounded-lg p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-zinc-100 flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-emerald-400" />
            Land Parcel / Site Coordinates
          </span>
          <button
            onClick={onTogglePickLocation}
            className={`px-2 py-1 rounded text-[11px] font-medium border transition flex items-center gap-1 ${
              isPickingLocation
                ? "bg-amber-500/20 border-amber-500 text-amber-300 animate-pulse"
                : "bg-zinc-800 border-zinc-700 text-zinc-300 hover:text-white"
            }`}
          >
            <Compass className="w-3 h-3" />
            {isPickingLocation ? "Click Map to Drop Site..." : "Pick Center on 3D Map"}
          </button>
        </div>

        {/* Quick Locality Selector */}
        <div>
          <label className="text-[10px] text-zinc-400 uppercase tracking-wider block mb-1">
            Quick Jump to Bengaluru Locality
          </label>
          <select
            onChange={(e) => {
              const loc = PRESET_LOCALITIES.find((l) => l.name === e.target.value);
              if (loc) handleSelectLocality(loc.lat, loc.lon);
            }}
            className="w-full bg-[#18181b] border border-[#333338] text-zinc-200 rounded p-1.5 text-xs focus:outline-none focus:border-zinc-400"
          >
            {PRESET_LOCALITIES.map((loc) => (
              <option key={loc.name} value={loc.name}>
                {loc.name}
              </option>
            ))}
          </select>
        </div>

        {/* Coordinate Badges */}
        <div className="grid grid-cols-2 gap-2 text-[11px]">
          <div className="bg-[#18181b] p-1.5 rounded border border-[#2d2d33]">
            <span className="text-zinc-500 block text-[9px] uppercase flex items-center justify-between">
              WGS84 Coordinates
              {loading && <Loader2 className="w-2.5 h-2.5 animate-spin text-emerald-400" />}
            </span>
            <span className="font-mono text-zinc-200">
              {selectedLat.toFixed(4)}°, {selectedLon.toFixed(4)}°
            </span>
          </div>
          <div className="bg-[#18181b] p-1.5 rounded border border-[#2d2d33]">
            <span className="text-zinc-500 block text-[9px] uppercase">Terrain Datum</span>
            <span className="font-semibold text-emerald-400">
              {Math.round(currentElevation)} m AMSL
            </span>
          </div>
        </div>

        {/* Ward Info Banner */}
        {evaluation && evaluation.wardNo && (
          <div className="p-2 rounded bg-indigo-950/40 border border-indigo-500/30 flex items-center justify-between">
            <div className="min-w-0">
              <span className="text-[9px] text-indigo-300 uppercase tracking-wider block">
                BBMP Municipal Ward Jurisdiction
              </span>
              <span className="font-semibold text-zinc-100 text-xs truncate block">
                Ward {evaluation.wardNo}: {evaluation.wardName}
              </span>
            </div>
            <span className="text-[10px] font-mono text-indigo-300 px-1.5 py-0.5 rounded bg-indigo-900/60 shrink-0">
              KGIS {evaluation.wardCode || "2003"}
            </span>
          </div>
        )}
      </div>

      {/* Sub Tabs */}
      <div className="flex border-b border-[#2d2d33] bg-[#141416] text-[11px] rounded-t">
        <button
          onClick={() => setActiveTab("feasibility")}
          className={`flex-1 py-1.5 text-center font-medium border-b-2 transition ${
            activeTab === "feasibility"
              ? "border-emerald-500 text-emerald-300 bg-zinc-800/40"
              : "border-transparent text-zinc-400 hover:text-zinc-200"
          }`}
        >
          Plot &amp; Building
        </button>
        <button
          onClick={() => setActiveTab("checks")}
          className={`flex-1 py-1.5 text-center font-medium border-b-2 transition ${
            activeTab === "checks"
              ? "border-emerald-500 text-emerald-300 bg-zinc-800/40"
              : "border-transparent text-zinc-400 hover:text-zinc-200"
          }`}
        >
          Due Diligence
        </button>
        <button
          onClick={() => setActiveTab("sources")}
          className={`flex-1 py-1.5 text-center font-medium border-b-2 transition ${
            activeTab === "sources"
              ? "border-emerald-500 text-emerald-300 bg-zinc-800/40"
              : "border-transparent text-zinc-400 hover:text-zinc-200"
          }`}
        >
          Govt Portals
        </button>
      </div>

      {/* TAB 1: 4-CORNER PLOT DRAWING & BUILDING FEASIBILITY */}
      {activeTab === "feasibility" && (
        <div className="space-y-3.5">
          {/* 4-Corner Custom Plot Drawing Box */}
          <div className="bg-[#222226] border border-[#2d2d33] rounded-lg p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                <PenTool className="w-3.5 h-3.5 text-emerald-400" />
                4-Point Plot Boundary Picker
              </span>
              {has4Corners && (
                <span className="text-[10px] text-emerald-300 bg-emerald-950/80 border border-emerald-500/40 px-1.5 py-0.5 rounded flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                  Plot Enclosed
                </span>
              )}
            </div>

            <p className="text-[11px] text-zinc-400 leading-snug">
              Click 4 corners on the 3D map to define any irregular or rectangular land parcel.
              Real boundary lengths and exact enclosed square footage will be computed dynamically.
            </p>

            {/* Drawing Trigger Button */}
            <div className="flex gap-2">
              <button
                onClick={onToggleDrawPlot}
                className={`flex-1 py-2 px-3 rounded font-medium text-xs flex items-center justify-center gap-2 border transition ${
                  isDrawingPlot
                    ? "bg-amber-500/20 border-amber-500 text-amber-300 animate-pulse"
                    : has4Corners
                    ? "bg-zinc-800 hover:bg-zinc-700 border-zinc-600 text-zinc-200"
                    : "bg-emerald-600 hover:bg-emerald-500 border-emerald-400/40 text-white shadow"
                }`}
              >
                <PenTool className="w-3.5 h-3.5" />
                {isDrawingPlot
                  ? `Click Point ${plotCorners.length + 1} of 4 on Map...`
                  : has4Corners
                  ? "Redraw 4 Corners"
                  : "Pick 4 Points on Map"}
              </button>

              {isDrawingPlot && plotCorners.length > 0 && (
                <button
                  onClick={onUndoPlotCorner}
                  title="Undo last corner"
                  className="px-2.5 py-2 rounded bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-300 flex items-center justify-center"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}

              {has4Corners && (
                <button
                  onClick={onClearPlotCorners}
                  title="Clear plot boundaries"
                  className="px-2.5 py-2 rounded bg-red-950/40 hover:bg-red-900/60 border border-red-500/40 text-red-300 flex items-center justify-center"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Quick Sample Button if no plot selected */}
            {!has4Corners && !isDrawingPlot && (
              <div className="pt-1">
                <button
                  onClick={() => {
                    const sampleCorners = createRectangularCorners(selectedLon, selectedLat, 40, 60);
                    onSetCustomCorners(sampleCorners);
                  }}
                  className="w-full py-1.5 px-2 rounded bg-[#18181b] hover:bg-[#1f1f24] border border-[#333338] text-[11px] text-zinc-300 hover:text-white flex items-center justify-center gap-1.5 transition"
                >
                  <Layers className="w-3.5 h-3.5 text-emerald-400" />
                  Or Sample a 40 × 60 ft Plot at Current Site
                </button>
              </div>
            )}

            {/* Corner Progress Steps */}
            <div className="grid grid-cols-2 gap-1.5 text-[10px]">
              {cornerLabels.map((lbl, idx) => {
                const corner = plotCorners[idx];
                const isNext = isDrawingPlot && plotCorners.length === idx;
                const isDone = !!corner;

                return (
                  <div
                    key={lbl.key}
                    className={`p-1.5 rounded border transition flex items-center justify-between ${
                      isNext
                        ? "bg-amber-950/40 border-amber-500 text-amber-200 animate-pulse"
                        : isDone
                        ? "bg-[#18181b] border-emerald-500/40 text-emerald-300"
                        : "bg-[#18181b] border-[#2d2d33] text-zinc-500"
                    }`}
                  >
                    <span className="font-medium flex items-center gap-1 truncate">
                      <span
                        className={`w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold ${
                          isDone
                            ? "bg-emerald-500 text-zinc-950"
                            : isNext
                            ? "bg-amber-400 text-zinc-950"
                            : "bg-zinc-800 text-zinc-400"
                        }`}
                      >
                        {lbl.key}
                      </span>
                      {lbl.title}
                    </span>
                    <span className="font-mono text-[9px]">
                      {isDone ? `${corner[1].toFixed(4)}°` : isNext ? "Click..." : "—"}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Boundary Dimensions Table (when 4 corners active) */}
            {has4Corners && evaluation && (
              <div className="pt-2 border-t border-[#2d2d33] space-y-1.5">
                <span className="text-[10px] text-zinc-400 uppercase tracking-wider block">
                  Enclosed Boundary Dimensions
                </span>
                <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono">
                  <div className="bg-[#18181b] p-1.5 rounded border border-[#2d2d33]">
                    <span className="text-[9px] text-zinc-500 block">Side A → B (Front)</span>
                    <span className="text-zinc-200">
                      {evaluation.edgeLengthsFt?.[0] ?? "—"} ft
                      <span className="text-zinc-500 text-[9px] ml-1">
                        ({evaluation.edgeLengthsM?.[0] ?? "—"}m)
                      </span>
                    </span>
                  </div>
                  <div className="bg-[#18181b] p-1.5 rounded border border-[#2d2d33]">
                    <span className="text-[9px] text-zinc-500 block">Side B → C (Right)</span>
                    <span className="text-zinc-200">
                      {evaluation.edgeLengthsFt?.[1] ?? "—"} ft
                      <span className="text-zinc-500 text-[9px] ml-1">
                        ({evaluation.edgeLengthsM?.[1] ?? "—"}m)
                      </span>
                    </span>
                  </div>
                  <div className="bg-[#18181b] p-1.5 rounded border border-[#2d2d33]">
                    <span className="text-[9px] text-zinc-500 block">Side C → D (Rear)</span>
                    <span className="text-zinc-200">
                      {evaluation.edgeLengthsFt?.[2] ?? "—"} ft
                      <span className="text-zinc-500 text-[9px] ml-1">
                        ({evaluation.edgeLengthsM?.[2] ?? "—"}m)
                      </span>
                    </span>
                  </div>
                  <div className="bg-[#18181b] p-1.5 rounded border border-[#2d2d33]">
                    <span className="text-[9px] text-zinc-500 block">Side D → A (Left)</span>
                    <span className="text-zinc-200">
                      {evaluation.edgeLengthsFt?.[3] ?? "—"} ft
                      <span className="text-zinc-500 text-[9px] ml-1">
                        ({evaluation.edgeLengthsM?.[3] ?? "—"}m)
                      </span>
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Road & Proposed Building Parameters */}
          <div className="bg-[#222226] border border-[#2d2d33] rounded-lg p-3 space-y-2.5">
            <span className="text-[10px] font-semibold text-zinc-300 uppercase tracking-wider block">
              Road &amp; Building Specifications
            </span>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] text-zinc-400 block mb-1">Abutting Road Width</label>
                <select
                  value={config.roadWidthM}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, roadWidthM: Number(e.target.value) }))
                  }
                  className="w-full bg-[#18181b] border border-[#333338] text-zinc-200 rounded p-1.5 text-xs"
                >
                  <option value={6.0}>&lt; 9.0m (&lt; 30 ft)</option>
                  <option value={9.0}>9.0m – 12.0m (30–40 ft)</option>
                  <option value={12.0}>12.0m – 15.0m (40–50 ft)</option>
                  <option value={18.0}>&gt; 18.0m (&gt; 60 ft)</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] text-zinc-400 block mb-1">Proposed Storeys</label>
                <select
                  value={config.floors}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, floors: Number(e.target.value) }))
                  }
                  className="w-full bg-[#18181b] border border-[#333338] text-zinc-200 rounded p-1.5 text-xs"
                >
                  <option value={1}>G + 0 (Bungalow)</option>
                  <option value={2}>G + 1 Floor</option>
                  <option value={3}>G + 2 Floors</option>
                  <option value={4}>Stilt + G + 2 / G + 3</option>
                  <option value={5}>Stilt + 4 Floors</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-[10px] text-zinc-400 block mb-1">Building Usage Category</label>
              <select
                value={config.buildingType}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    buildingType: e.target.value as "residential" | "commercial" | "mixed"
                  }))
                }
                className="w-full bg-[#18181b] border border-[#333338] text-zinc-200 rounded p-1.5 text-xs"
              >
                <option value="residential">Residential (Villa / Independent / Apartment)</option>
                <option value="commercial">Commercial (Office / Retail / Clinic)</option>
                <option value="mixed">Mixed-Use (Commercial Ground + Residential Above)</option>
              </select>
            </div>
          </div>

          {/* Computed Statutory Calculations */}
          {evaluation && (
            <div className="bg-[#222226] border border-[#2d2d33] rounded-lg p-3 space-y-2">
              <span className="text-[10px] font-semibold text-emerald-400 uppercase tracking-wider block">
                BDA Master Plan &amp; Bye-Law Sanction Calculations
              </span>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2 rounded bg-[#18181b] border border-[#2d2d33]">
                  <span className="text-zinc-500 text-[10px] block">Enclosed Plot Area</span>
                  <span className="font-semibold text-zinc-100 text-sm">
                    {evaluation.plotAreaSqFt.toLocaleString()} sq.ft
                  </span>
                  <span className="text-[10px] text-zinc-400 block">
                    {evaluation.plotAreaSqM} m² • {(evaluation.plotAreaSqFt / 1089).toFixed(2)} Guntas
                  </span>
                </div>

                <div className="p-2 rounded bg-[#18181b] border border-[#2d2d33]">
                  <span className="text-zinc-500 text-[10px] block">Permissible FAR</span>
                  <span className="font-semibold text-emerald-400 text-sm">
                    {evaluation.permissibleFar.toFixed(2)}
                  </span>
                  <span className="text-[10px] text-zinc-400 block">
                    Max BUA: {evaluation.maxBuiltUpAreaSqFt.toLocaleString()} sq.ft
                  </span>
                </div>

                <div className="p-2 rounded bg-[#18181b] border border-[#2d2d33]">
                  <span className="text-zinc-500 text-[10px] block">Ground Coverage</span>
                  <span className="font-semibold text-zinc-100">{evaluation.maxCoveragePct}%</span>
                  <span className="text-[10px] text-zinc-400 block">
                    {Math.round(evaluation.plotAreaSqFt * (evaluation.maxCoveragePct / 100))} sq.ft footprint
                  </span>
                </div>

                <div className="p-2 rounded bg-[#18181b] border border-[#2d2d33]">
                  <span className="text-zinc-500 text-[10px] block">Max Height (AAI/BBMP)</span>
                  <span className="font-semibold text-zinc-100">{evaluation.maxPermissibleHeightM} m</span>
                  <span className="text-[10px] text-zinc-400 block">PTE {evaluation.maxPermissibleElevationM}m</span>
                </div>
              </div>

              {/* Setback Requirements */}
              <div className="pt-2 border-t border-[#2d2d33]">
                <span className="text-[10px] text-zinc-400 uppercase tracking-wider block mb-1">
                  Mandatory Building Setbacks (BBMP Table 5)
                </span>
                <div className="grid grid-cols-4 gap-1 text-center font-mono text-[11px]">
                  <div className="p-1 rounded bg-[#18181b] border border-[#2d2d33]">
                    <span className="text-[9px] text-zinc-500 block">FRONT</span>
                    <span className="text-zinc-200">{evaluation.setbacks.frontM}m</span>
                  </div>
                  <div className="p-1 rounded bg-[#18181b] border border-[#2d2d33]">
                    <span className="text-[9px] text-zinc-500 block">REAR</span>
                    <span className="text-zinc-200">{evaluation.setbacks.rearM}m</span>
                  </div>
                  <div className="p-1 rounded bg-[#18181b] border border-[#2d2d33]">
                    <span className="text-[9px] text-zinc-500 block">LEFT</span>
                    <span className="text-zinc-200">{evaluation.setbacks.leftM}m</span>
                  </div>
                  <div className="p-1 rounded bg-[#18181b] border border-[#2d2d33]">
                    <span className="text-[9px] text-zinc-500 block">RIGHT</span>
                    <span className="text-zinc-200">{evaluation.setbacks.rightM}m</span>
                  </div>
                </div>
              </div>

              {/* Rainwater Harvesting & Solar Mandate */}
              <div className="pt-1 text-[11px] text-zinc-400 flex items-center justify-between">
                <span className="flex items-center gap-1 text-sky-400">
                  <Droplets className="w-3.5 h-3.5" />
                  RWH Tank: {evaluation.rwhRequiredLiters.toLocaleString()} L
                </span>
                <span className="text-amber-400 font-medium">
                  {evaluation.solarMandatory ? "Solar Mandated" : "Solar Optional"}
                </span>
              </div>
            </div>
          )}

          {/* 3D Holographic Preview Button */}
          <button
            onClick={handleTogglePreview}
            className={`w-full py-2 px-3 rounded font-medium text-xs flex items-center justify-center gap-2 border transition shadow-lg ${
              isPreviewActive
                ? "bg-red-500/20 border-red-500/50 text-red-300 hover:bg-red-500/30"
                : "bg-emerald-600 hover:bg-emerald-500 border-emerald-400/40 text-white"
            }`}
          >
            <Building className="w-4 h-4" />
            {isPreviewActive ? "Remove 3D Building Preview" : "Generate 3D Architectural Hologram on Plot"}
          </button>
        </div>
      )}

      {/* TAB 2: STATUTORY DUE DILIGENCE CHECKS */}
      {activeTab === "checks" && (
        <div className="space-y-2.5">
          {evaluation &&
            evaluation.checks.map((check) => {
              const isPass = check.status === "pass";
              const isWarning = check.status === "warning";
              const isViolation = check.status === "violation";

              return (
                <div
                  key={check.title}
                  className={`p-2.5 rounded-lg border text-xs space-y-1.5 transition ${
                    isViolation
                      ? "bg-red-950/40 border-red-500/50"
                      : isWarning
                      ? "bg-amber-950/40 border-amber-500/50"
                      : isPass
                      ? "bg-emerald-950/30 border-emerald-500/30"
                      : "bg-[#222226] border-[#2d2d33]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {isViolation ? (
                        <ShieldAlert className="w-4 h-4 text-red-400 shrink-0" />
                      ) : isWarning ? (
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                      ) : isPass ? (
                        <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <Info className="w-4 h-4 text-indigo-400 shrink-0" />
                      )}
                      <span className="font-semibold text-zinc-100 truncate">{check.title}</span>
                    </div>

                    {check.metric && (
                      <span
                        className={`text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0 ${
                          isViolation
                            ? "bg-red-900/60 text-red-200"
                            : isWarning
                            ? "bg-amber-900/60 text-amber-200"
                            : "bg-emerald-900/60 text-emerald-200"
                        }`}
                      >
                        {check.metric}
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] text-zinc-300 leading-relaxed">{check.message}</p>

                  <div className="flex justify-between items-center text-[10px] text-zinc-500 pt-1 border-t border-zinc-700/40">
                    <span className="truncate">{check.authority}</span>
                    {check.referenceDoc && <span className="italic truncate">{check.referenceDoc}</span>}
                  </div>
                </div>
              );
            })}
        </div>
      )}

      {/* TAB 3: GOVERNMENT & VERIFICATION PORTALS */}
      {activeTab === "sources" && (
        <div className="space-y-2.5">
          <span className="text-[11px] font-medium text-zinc-400 uppercase tracking-wider block">
            Official Karnataka Land &amp; Survey Verification Portals
          </span>

          {/* MapsHalli */}
          <a
            href="https://swd.mapshalli.org/"
            target="_blank"
            rel="noopener noreferrer"
            className="block p-2.5 rounded bg-[#222226] hover:bg-[#28282e] border border-[#2d2d33] hover:border-zinc-500 transition group"
          >
            <div className="flex items-center justify-between text-zinc-200 group-hover:text-white font-medium">
              <span className="flex items-center gap-1.5">
                <Compass className="w-4 h-4 text-sky-400" />
                MapsHalli SWD Historical Maps
              </span>
              <ExternalLink className="w-3.5 h-3.5 text-zinc-500 group-hover:text-sky-400" />
            </div>
            <p className="text-[10px] text-zinc-400 mt-1">
              Overlays 100-year-old 1904 Mysore survey maps &amp; BBMP Stormwater Drains on modern Google Maps to spot dried streams.
            </p>
          </a>

          {/* Dishaank */}
          <a
            href="https://play.google.com/store/apps/details?id=com.ksrsac.dishaank"
            target="_blank"
            rel="noopener noreferrer"
            className="block p-2.5 rounded bg-[#222226] hover:bg-[#28282e] border border-[#2d2d33] hover:border-zinc-500 transition group"
          >
            <div className="flex items-center justify-between text-zinc-200 group-hover:text-white font-medium">
              <span className="flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-emerald-400" />
                Dishaank (KSRSAC Survey Number App)
              </span>
              <ExternalLink className="w-3.5 h-3.5 text-zinc-500 group-hover:text-emerald-400" />
            </div>
            <p className="text-[10px] text-zinc-400 mt-1">
              Karnataka Revenue Dept app matching phone GPS with digitized cadastral survey boundaries and Gomala/Kharab classification.
            </p>
          </a>

          {/* TalkingLands */}
          <a
            href="https://talkinglands.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="block p-2.5 rounded bg-[#222226] hover:bg-[#28282e] border border-[#2d2d33] hover:border-zinc-500 transition group"
          >
            <div className="flex items-center justify-between text-zinc-200 group-hover:text-white font-medium">
              <span className="flex items-center gap-1.5">
                <Building className="w-4 h-4 text-amber-400" />
                TalkingLands Spatial Due Diligence
              </span>
              <ExternalLink className="w-3.5 h-3.5 text-zinc-500 group-hover:text-amber-400" />
            </div>
            <p className="text-[10px] text-zinc-400 mt-1">
              Proptech spatial platform with 150+ GIS layers: master plan zoning, high-tension lines, and title encumbrances.
            </p>
          </a>

          {/* Rajakaluve.org */}
          <a
            href="https://www.rajakaluve.org/"
            target="_blank"
            rel="noopener noreferrer"
            className="block p-2.5 rounded bg-[#222226] hover:bg-[#28282e] border border-[#2d2d33] hover:border-zinc-500 transition group"
          >
            <div className="flex items-center justify-between text-zinc-200 group-hover:text-white font-medium">
              <span className="flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-red-400" />
                Rajakaluve.org (IIMB-BBMP Encroachment Checker)
              </span>
              <ExternalLink className="w-3.5 h-3.5 text-zinc-500 group-hover:text-red-400" />
            </div>
            <p className="text-[10px] text-zinc-400 mt-1">
              Select Taluk, Hobli, Village &amp; Survey Number to verify if BBMP has classified the land as an encroachment zone.
            </p>
          </a>

          {/* Bhoomi Portal */}
          <a
            href="https://landrecords.karnataka.gov.in/service2/"
            target="_blank"
            rel="noopener noreferrer"
            className="block p-2.5 rounded bg-[#222226] hover:bg-[#28282e] border border-[#2d2d33] hover:border-zinc-500 transition group"
          >
            <div className="flex items-center justify-between text-zinc-200 group-hover:text-white font-medium">
              <span className="flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-indigo-400" />
                Bhoomi Online RTC / Pahani
              </span>
              <ExternalLink className="w-3.5 h-3.5 text-zinc-500 group-hover:text-indigo-400" />
            </div>
            <p className="text-[10px] text-zinc-400 mt-1">
              Karnataka Revenue Department&apos;s official Record of Rights, Tenancy and Crops (RTC) search.
            </p>
          </a>
        </div>
      )}
    </div>
  );
}