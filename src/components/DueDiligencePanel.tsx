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
  Loader2
} from "lucide-react";
import { BuildingConfig, SiteEvaluationResult } from "@/types/due-diligence";
import { evaluateSite } from "@/utils/land-due-diligence";

interface DueDiligencePanelProps {
  currentLat: number;
  currentLon: number;
  currentElevation?: number;
  isPickingLocation: boolean;
  onTogglePickLocation: () => void;
  onSelectSite: (lat: number, lon: number) => void;
  onPreview3DBuilding: (config: BuildingConfig, lat: number, lon: number, result: SiteEvaluationResult) => void;
  onClear3DBuilding: () => void;
}

const PRESET_PLOTS = [
  { name: "30 × 40 ft (1,200 sq.ft)", width: 30, depth: 40 },
  { name: "30 × 50 ft (1,500 sq.ft)", width: 30, depth: 50 },
  { name: "40 × 60 ft (2,400 sq.ft)", width: 40, depth: 60 },
  { name: "50 × 80 ft (4,000 sq.ft)", width: 50, depth: 80 }
];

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
  onClear3DBuilding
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
    plotWidthFt: 30,
    plotDepthFt: 40,
    roadWidthM: 9.0,
    floors: 3,
    buildingType: "residential"
  });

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
            onPreviewRef.current(config, selectedLat, selectedLon, res);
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

  const handleApplyPreset = (width: number, depth: number) => {
    setConfig((prev) => ({
      ...prev,
      plotWidthFt: width,
      plotDepthFt: depth
    }));
  };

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
        onPreview3DBuilding(config, selectedLat, selectedLon, evaluation);
      }
    }
  };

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
            {isPickingLocation ? "Click Map to Drop Site..." : "Pick on 3D Map"}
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
          Building Calculator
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

      {/* TAB 1: BUILDING FEASIBILITY & BDA RULES */}
      {activeTab === "feasibility" && (
        <div className="space-y-3.5">
          {/* Plot Preset Buttons */}
          <div>
            <span className="text-[10px] text-zinc-400 uppercase tracking-wider block mb-1.5">
              Standard Bengaluru Plot Sizes
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {PRESET_PLOTS.map((preset) => {
                const isSelected =
                  config.plotWidthFt === preset.width && config.plotDepthFt === preset.depth;
                return (
                  <button
                    key={preset.name}
                    onClick={() => handleApplyPreset(preset.width, preset.depth)}
                    className={`p-1.5 rounded border text-left text-[11px] transition ${
                      isSelected
                        ? "bg-emerald-950/60 border-emerald-500/80 text-emerald-200 font-medium"
                        : "bg-[#222226] border-[#2d2d33] text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    {preset.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dimension Controls */}
          <div className="bg-[#222226] border border-[#2d2d33] rounded-lg p-3 space-y-2.5">
            <span className="text-[10px] font-semibold text-zinc-300 uppercase tracking-wider block">
              Site & Road Parameters
            </span>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] text-zinc-400 block mb-1">
                  Width: <span className="text-zinc-200 font-mono font-medium">{config.plotWidthFt} ft</span>
                </label>
                <input
                  type="range"
                  min={20}
                  max={100}
                  step={5}
                  value={config.plotWidthFt}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, plotWidthFt: Number(e.target.value) }))
                  }
                  className="w-full accent-emerald-500 cursor-pointer"
                />
              </div>

              <div>
                <label className="text-[10px] text-zinc-400 block mb-1">
                  Depth: <span className="text-zinc-200 font-mono font-medium">{config.plotDepthFt} ft</span>
                </label>
                <input
                  type="range"
                  min={30}
                  max={120}
                  step={5}
                  value={config.plotDepthFt}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, plotDepthFt: Number(e.target.value) }))
                  }
                  className="w-full accent-emerald-500 cursor-pointer"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#2d2d33]">
              <div>
                <label className="text-[10px] text-zinc-400 block mb-1">Abutting Road Width</label>
                <select
                  value={config.roadWidthM}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, roadWidthM: Number(e.target.value) }))
                  }
                  className="w-full bg-[#18181b] border border-[#333338] text-zinc-200 rounded p-1 text-xs"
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
                  className="w-full bg-[#18181b] border border-[#333338] text-zinc-200 rounded p-1 text-xs"
                >
                  <option value={1}>G + 0 (Bungalow)</option>
                  <option value={2}>G + 1 Floor</option>
                  <option value={3}>G + 2 Floors</option>
                  <option value={4}>Stilt + G + 2 / G + 3</option>
                  <option value={5}>Stilt + 4 Floors</option>
                </select>
              </div>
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
                  <span className="text-zinc-500 text-[10px] block">Plot Area</span>
                  <span className="font-semibold text-zinc-100">
                    {evaluation.plotAreaSqFt.toLocaleString()} sq.ft
                  </span>
                  <span className="text-[10px] text-zinc-400 block">({evaluation.plotAreaSqM} m²)</span>
                </div>

                <div className="p-2 rounded bg-[#18181b] border border-[#2d2d33]">
                  <span className="text-zinc-500 text-[10px] block">Permissible FAR</span>
                  <span className="font-semibold text-emerald-400 text-sm">
                    {evaluation.permissibleFar.toFixed(2)}
                  </span>
                  <span className="text-[10px] text-zinc-400 block">
                    Max: {evaluation.maxBuiltUpAreaSqFt.toLocaleString()} sq.ft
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
