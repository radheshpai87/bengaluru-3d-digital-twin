"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  ShieldAlert,
  ShieldCheck,
  Building,
  Compass,
  MapPin,
  AlertTriangle,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  PenTool,
  RotateCcw,
  CheckCircle2,
  Trash2,
  Sparkles,
  Info,
  Landmark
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

const POPULAR_AREAS = [
  { name: "Indiranagar (100ft Rd)", lat: 12.9637, lon: 77.6362 },
  { name: "Koramangala (4th Block)", lat: 12.9346, lon: 77.6278 },
  { name: "HSR Layout (Sector 1)", lat: 12.8904, lon: 77.6432 },
  { name: "Whitefield (ITPB Zone)", lat: 12.9700, lon: 77.7330 },
  { name: "MG Road (Central)", lat: 12.9740, lon: 77.6078 },
  { name: "Bellandur (Catchment)", lat: 12.9348, lon: 77.6664 },
  { name: "Hebbal (Ring Road)", lat: 13.0350, lon: 77.5920 },
  { name: "Yelahanka (New Town)", lat: 13.0980, lon: 77.5862 }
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
  const [showAdvancedDetails, setShowAdvancedDetails] = useState<boolean>(false);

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

  // Sync customCorners when plotCorners change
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

  // Evaluate site whenever location or config changes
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

  // Sync with parent coordinates
  useEffect(() => {
    setSelectedLat(currentLat);
    setSelectedLon(currentLon);
  }, [currentLat, currentLon]);

  const handleSelectArea = (lat: number, lon: number) => {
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

  const has4Corners = plotCorners.length === 4;

  // Determine simple safety status
  const isSafe =
    evaluation &&
    evaluation.lakeBufferStatus === "pass" &&
    evaluation.drainBufferStatus === "pass";

  const hasWarning =
    evaluation &&
    (evaluation.lakeBufferStatus === "warning" || evaluation.drainBufferStatus === "warning");

  return (
    <div className="space-y-3.5 text-xs select-none">
      {/* STEP 1: CHOOSE LOCATION */}
      <div className="bg-[#1f1f23] border border-[#2e2e34] rounded-xl p-3 space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-zinc-100 flex items-center gap-1.5 text-xs">
            <MapPin className="w-4 h-4 text-emerald-400" />
            1. Select Area
            {loading && (
              <span className="w-2.5 h-2.5 rounded-full border border-emerald-400 border-t-transparent animate-spin ml-1" />
            )}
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
            {isPickingLocation ? "Click map..." : "Pick on Map"}
          </button>
        </div>

        <select
          onChange={(e) => {
            const loc = POPULAR_AREAS.find((l) => l.name === e.target.value);
            if (loc) handleSelectArea(loc.lat, loc.lon);
          }}
          className="w-full bg-[#161618] border border-[#333338] text-zinc-200 rounded-lg p-2 text-xs focus:outline-none focus:border-emerald-500"
        >
          {POPULAR_AREAS.map((loc) => (
            <option key={loc.name} value={loc.name}>
              {loc.name}
            </option>
          ))}
        </select>

        {evaluation && evaluation.wardName && (
          <div className="text-[11px] text-zinc-400 flex items-center justify-between pt-1">
            <span>
              Municipal Ward:{" "}
              <strong className="text-zinc-200">
                {evaluation.wardName} (Ward {evaluation.wardNo})
              </strong>
            </span>
            <span className="text-emerald-400 font-mono text-[10px]">
              {Math.round(currentElevation)}m elev.
            </span>
          </div>
        )}
      </div>

      {/* STEP 2: DEFINE PLOT */}
      <div className="bg-[#1f1f23] border border-[#2e2e34] rounded-xl p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-zinc-100 flex items-center gap-1.5 text-xs">
            <PenTool className="w-4 h-4 text-emerald-400" />
            2. Choose Your Plot
          </span>
          {has4Corners && (
            <span className="text-[10px] text-emerald-300 bg-emerald-950/70 border border-emerald-500/40 px-1.5 py-0.5 rounded-full flex items-center gap-1 font-medium">
              <CheckCircle2 className="w-3 h-3 text-emerald-400" />
              Plot Defined
            </span>
          )}
        </div>

        {/* Action Button: Draw 4 Corners */}
        <div className="space-y-1.5">
          <button
            onClick={onToggleDrawPlot}
            className={`w-full py-2.5 px-3 rounded-lg font-medium text-xs flex items-center justify-center gap-2 border transition shadow-sm ${
              isDrawingPlot
                ? "bg-amber-500/20 border-amber-500 text-amber-300 animate-pulse"
                : has4Corners
                ? "bg-zinc-800 hover:bg-zinc-700 border-zinc-600 text-zinc-200"
                : "bg-emerald-600 hover:bg-emerald-500 border-emerald-400/40 text-white font-semibold"
            }`}
          >
            <PenTool className="w-3.5 h-3.5" />
            {isDrawingPlot
              ? `Click Corner ${plotCorners.length + 1} of 4 on Map...`
              : has4Corners
              ? "Redraw 4 Corners on Map"
              : "Click 4 Corners of Plot on Map"}
          </button>

          {/* Helper buttons during or after drawing */}
          <div className="flex gap-2">
            {isDrawingPlot && plotCorners.length > 0 && (
              <button
                onClick={onUndoPlotCorner}
                className="flex-1 py-1.5 px-2 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] font-medium border border-zinc-700 flex items-center justify-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                Undo Last Corner
              </button>
            )}

            {!has4Corners && !isDrawingPlot && (
              <button
                onClick={() => {
                  const sampleCorners = createRectangularCorners(selectedLon, selectedLat, 30, 40);
                  onSetCustomCorners(sampleCorners);
                }}
                className="w-full py-1.5 px-2 rounded bg-[#161618] hover:bg-zinc-800 border border-[#333338] text-[11px] text-zinc-300 hover:text-white flex items-center justify-center gap-1.5 transition"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                Quick Test: Sample 30 × 40 ft Plot
              </button>
            )}

            {has4Corners && (
              <button
                onClick={onClearPlotCorners}
                className="py-1 px-2.5 rounded bg-zinc-800 hover:bg-red-950/40 hover:text-red-300 text-zinc-400 text-[11px] border border-zinc-700 transition flex items-center gap-1"
              >
                <Trash2 className="w-3 h-3" />
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Defined Plot Summary Card */}
        {has4Corners && evaluation && (
          <div className="bg-[#161618] border border-emerald-500/30 rounded-lg p-2.5 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-zinc-400 text-[11px]">Enclosed Plot Area:</span>
              <span className="font-bold text-zinc-100 text-sm">
                {evaluation.plotAreaSqFt.toLocaleString()} sq ft
              </span>
            </div>
            <div className="text-[10px] text-zinc-400 flex items-center justify-between">
              <span>{evaluation.plotAreaSqM} m²</span>
              <span className="text-emerald-400 font-medium">
                ~{((evaluation.plotAreaSqFt || 0) / 1089).toFixed(2)} Gunta
              </span>
            </div>
            {evaluation.edgeLengthsFt && evaluation.edgeLengthsFt.length >= 4 && (
              <div className="pt-1.5 border-t border-zinc-800 text-[10px] text-zinc-400 flex justify-between font-mono">
                <span>Side 1: {Math.round(evaluation.edgeLengthsFt[0])} ft</span>
                <span>Side 2: {Math.round(evaluation.edgeLengthsFt[1])} ft</span>
                <span>Side 3: {Math.round(evaluation.edgeLengthsFt[2])} ft</span>
                <span>Side 4: {Math.round(evaluation.edgeLengthsFt[3])} ft</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* STEP 3: WHAT DO YOU WANT TO BUILD? */}
      <div className="bg-[#1f1f23] border border-[#2e2e34] rounded-xl p-3 space-y-2">
        <span className="font-semibold text-zinc-100 flex items-center gap-1.5 text-xs">
          <Building className="w-4 h-4 text-emerald-400" />
          3. What Are You Building?
        </span>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[10px] text-zinc-400 block mb-1">Road in Front</label>
            <select
              value={config.roadWidthM}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, roadWidthM: Number(e.target.value) }))
              }
              className="w-full bg-[#161618] border border-[#333338] text-zinc-200 rounded-lg p-1.5 text-xs"
            >
              <option value={6.0}>Narrow Lane (&lt; 30 ft)</option>
              <option value={9.0}>Normal Street (30–40 ft)</option>
              <option value={12.0}>Wide Road (40–50 ft)</option>
              <option value={18.0}>Main Road (&gt; 60 ft)</option>
            </select>
          </div>

          <div>
            <label className="text-[10px] text-zinc-400 block mb-1">Floors Planned</label>
            <select
              value={config.floors}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, floors: Number(e.target.value) }))
              }
              className="w-full bg-[#161618] border border-[#333338] text-zinc-200 rounded-lg p-1.5 text-xs"
            >
              <option value={1}>1 Floor (Ground only)</option>
              <option value={2}>2 Floors (G + 1)</option>
              <option value={3}>3 Floors (G + 2)</option>
              <option value={4}>4 Floors (Stilt + 3)</option>
              <option value={5}>5 Floors (Stilt + 4)</option>
            </select>
          </div>
        </div>
      </div>

      {/* STEP 4: LAND OWNERSHIP & GOVERNMENT VERIFICATION (BANGALORE ONE) */}
      {evaluation && evaluation.ownership && (
        <div
          className={`rounded-xl p-3 border space-y-2.5 transition ${
            evaluation.ownership.isGovernmentLand
              ? "bg-red-950/30 border-red-500/50"
              : "bg-[#1f1f23] border-[#2e2e34]"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="font-semibold text-zinc-100 flex items-center gap-1.5 text-xs">
              <Landmark className="w-4 h-4 text-amber-400" />
              4. Land Ownership &amp; Govt Check
            </span>
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border ${
                evaluation.ownership.isGovernmentLand
                  ? "bg-red-900/50 text-red-300 border-red-500/50"
                  : "bg-emerald-950/80 text-emerald-300 border-emerald-500/40"
              }`}
            >
              {evaluation.ownership.isGovernmentLand
                ? "Government Property"
                : "Private / Purchased Land"}
            </span>
          </div>

          {/* Ownership Breakdown */}
          <div className="bg-[#161618] rounded-lg p-2.5 space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="text-zinc-400">Ownership Title:</span>
              <span className="font-semibold text-zinc-200">
                {evaluation.ownership.ownershipTitle}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-400">Purchase / Sale Status:</span>
              <span
                className={`font-semibold ${
                  evaluation.ownership.isGovernmentLand
                    ? "text-red-400"
                    : "text-emerald-400"
                }`}
              >
                {evaluation.ownership.purchaseEligibility}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-400">BBMP e-Khata Eligibility:</span>
              <span className="font-medium text-zinc-300">
                {evaluation.ownership.khataStatus}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-400">Kharab Classification:</span>
              <span className="font-medium text-zinc-300">
                {evaluation.ownership.kharabClassification}
              </span>
            </div>
          </div>

          {/* Primary Legal Note */}
          <p className="text-[11px] text-zinc-300 leading-relaxed bg-[#161618]/60 p-2 rounded border border-zinc-800">
            {evaluation.ownership.dueDiligenceNotes[0]}
          </p>

          {/* Bangalore One Integrated Citizen Verification Portals */}
          <div className="pt-1.5 border-t border-zinc-800/80 space-y-1.5">
            <span className="text-[10px] text-zinc-400 uppercase font-semibold block flex items-center justify-between">
              <span>Verify on Bangalore One &amp; Karnataka Portals</span>
              <span className="text-amber-400 font-mono text-[9px]">Official GoK Portals</span>
            </span>

            <div className="grid grid-cols-2 gap-1.5 text-[10px]">
              <a
                href={evaluation.ownership.bangaloreOneServices.kaveriEcUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="p-1.5 rounded bg-[#161618] hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-600 transition flex items-center justify-between text-zinc-300 hover:text-white group"
              >
                <div className="truncate mr-1">
                  <div className="font-medium text-zinc-200 group-hover:text-amber-300 truncate">Kaveri 2.0 (EC)</div>
                  <div className="text-[9px] text-zinc-500 truncate">Check past 30y sales</div>
                </div>
                <ExternalLink className="w-3 h-3 text-zinc-500 group-hover:text-amber-400 shrink-0" />
              </a>

              <a
                href={evaluation.ownership.bangaloreOneServices.bhoomiRtcUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="p-1.5 rounded bg-[#161618] hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-600 transition flex items-center justify-between text-zinc-300 hover:text-white group"
              >
                <div className="truncate mr-1">
                  <div className="font-medium text-zinc-200 group-hover:text-emerald-300 truncate">Bhoomi RTC (Pahani)</div>
                  <div className="text-[9px] text-zinc-500 truncate">Govt owner check</div>
                </div>
                <ExternalLink className="w-3 h-3 text-zinc-500 group-hover:text-emerald-400 shrink-0" />
              </a>

              <a
                href={evaluation.ownership.bangaloreOneServices.eAasthiKhataUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="p-1.5 rounded bg-[#161618] hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-600 transition flex items-center justify-between text-zinc-300 hover:text-white group"
              >
                <div className="truncate mr-1">
                  <div className="font-medium text-zinc-200 group-hover:text-sky-300 truncate">BBMP e-Aasthi</div>
                  <div className="text-[9px] text-zinc-500 truncate">Digital e-Khata status</div>
                </div>
                <ExternalLink className="w-3 h-3 text-zinc-500 group-hover:text-sky-400 shrink-0" />
              </a>

              <a
                href={evaluation.ownership.bangaloreOneServices.bangaloreOnePortalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="p-1.5 rounded bg-[#161618] hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-600 transition flex items-center justify-between text-zinc-300 hover:text-white group"
              >
                <div className="truncate mr-1">
                  <div className="font-medium text-zinc-200 group-hover:text-indigo-300 truncate">Bangalore One</div>
                  <div className="text-[9px] text-zinc-500 truncate">Citizen services portal</div>
                </div>
                <ExternalLink className="w-3 h-3 text-zinc-500 group-hover:text-indigo-400 shrink-0" />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* STEP 5: BUILDING FEASIBILITY & SAFETY VERDICT */}
      {evaluation && (
        <div
          className={`rounded-xl p-3 border space-y-2.5 transition ${
            isSafe
              ? "bg-emerald-950/30 border-emerald-500/40"
              : hasWarning
              ? "bg-amber-950/30 border-amber-500/40"
              : "bg-red-950/40 border-red-500/50"
          }`}
        >
          {/* Header Status */}
          <div className="flex items-center gap-2">
            {isSafe ? (
              <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
            ) : hasWarning ? (
              <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
            ) : (
              <ShieldAlert className="w-5 h-5 text-red-400 shrink-0" />
            )}
            <div>
              <div className="font-bold text-zinc-100 text-xs">
                {isSafe
                  ? "Safe to Build: Plot Approved"
                  : hasWarning
                  ? "Caution: Near Environmental Buffer"
                  : "Critical Risk: Buffer Zone Violation"}
              </div>
              <div className="text-[10px] text-zinc-400">
                {isSafe
                  ? "Plot is clear of lakes, stormwater drains, and flight height limits."
                  : "Please review buffer clearances before purchase or construction."}
              </div>
            </div>
          </div>

          {/* Key Simple Answers */}
          <div className="bg-[#161618]/80 rounded-lg p-2.5 space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="text-zinc-400">Max Built-Up Area:</span>
              <span className="font-semibold text-zinc-100">
                {evaluation.maxBuiltUpAreaSqFt.toLocaleString()} sq ft
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-400">Max Height Allowed:</span>
              <span className="font-semibold text-zinc-100">
                Up to {evaluation.maxPermissibleHeightM} meters
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-400">Distance to Lake:</span>
              <span className={evaluation.lakeBufferStatus === "pass" ? "text-emerald-400 font-medium" : "text-amber-400 font-medium"}>
                {evaluation.nearestLakeDistanceM}m ({evaluation.lakeBufferStatus === "pass" ? "Safe" : "Near 75m buffer"})
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-400">Distance to Storm Drain:</span>
              <span className={evaluation.drainBufferStatus === "pass" ? "text-emerald-400 font-medium" : "text-amber-400 font-medium"}>
                {evaluation.nearestDrainDistanceM}m ({evaluation.drainBufferStatus === "pass" ? "Safe" : "Near buffer"})
              </span>
            </div>
          </div>

          {/* 3D Hologram Toggle Button */}
          <button
            onClick={handleTogglePreview}
            className={`w-full py-2.5 px-3 rounded-lg font-semibold text-xs flex items-center justify-center gap-2 border transition shadow-lg ${
              isPreviewActive
                ? "bg-red-500/20 border-red-500/50 text-red-200 hover:bg-red-500/30"
                : "bg-emerald-600 hover:bg-emerald-500 border-emerald-400/40 text-white"
            }`}
          >
            <Building className="w-4 h-4" />
            {isPreviewActive ? "Remove 3D Building Preview" : "Show 3D Building on Map"}
          </button>
        </div>
      )}

      {/* OPTIONAL ACCORDION: DETAILED BYE-LAWS & GOVT PORTALS */}
      <div className="border border-[#2e2e34] rounded-xl overflow-hidden bg-[#1a1a1d]">
        <button
          onClick={() => setShowAdvancedDetails(!showAdvancedDetails)}
          className="w-full p-2.5 flex items-center justify-between text-zinc-300 hover:text-white transition text-[11px] font-medium"
        >
          <span className="flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-sky-400" />
            Detailed Bye-Laws &amp; Govt Portals
          </span>
          {showAdvancedDetails ? (
            <ChevronUp className="w-4 h-4 text-zinc-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-zinc-400" />
          )}
        </button>

        {showAdvancedDetails && evaluation && (
          <div className="p-3 pt-0 space-y-3 text-[11px] border-t border-[#2e2e34]">
            {/* Setbacks */}
            <div className="pt-2">
              <span className="text-zinc-400 text-[10px] uppercase font-semibold block mb-1">
                Mandatory Setbacks (BBMP Table 5)
              </span>
              <div className="grid grid-cols-4 gap-1 text-center font-mono text-[10px]">
                <div className="p-1 rounded bg-[#161618] border border-zinc-800">
                  <span className="text-zinc-500 block text-[9px]">Front</span>
                  <span className="text-zinc-200">{evaluation.setbacks.frontM}m</span>
                </div>
                <div className="p-1 rounded bg-[#161618] border border-zinc-800">
                  <span className="text-zinc-500 block text-[9px]">Rear</span>
                  <span className="text-zinc-200">{evaluation.setbacks.rearM}m</span>
                </div>
                <div className="p-1 rounded bg-[#161618] border border-zinc-800">
                  <span className="text-zinc-500 block text-[9px]">Left</span>
                  <span className="text-zinc-200">{evaluation.setbacks.leftM}m</span>
                </div>
                <div className="p-1 rounded bg-[#161618] border border-zinc-800">
                  <span className="text-zinc-500 block text-[9px]">Right</span>
                  <span className="text-zinc-200">{evaluation.setbacks.rightM}m</span>
                </div>
              </div>
            </div>

            {/* Environmental Requirements */}
            <div className="text-[10px] text-zinc-400 space-y-1">
              <div>
                Rainwater Tank:{" "}
                <strong className="text-zinc-200">
                  {evaluation.rwhRequiredLiters.toLocaleString()} Litres required
                </strong>
              </div>
              <div>
                Solar Water Heater:{" "}
                <strong className="text-zinc-200">
                  {evaluation.solarMandatory ? "Mandatory for this plot" : "Optional"}
                </strong>
              </div>
            </div>

            {/* Official Portals */}
            <div className="pt-2 border-t border-zinc-800 space-y-1.5">
              <span className="text-zinc-400 text-[10px] uppercase font-semibold block">
                Official Karnataka Verification Links
              </span>

              <a
                href="https://swd.mapshalli.org/"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between p-1.5 rounded bg-[#161618] hover:bg-zinc-800 text-zinc-300 transition"
              >
                <span>MapsHalli 1904 Drain Overlay</span>
                <ExternalLink className="w-3 h-3 text-zinc-500" />
              </a>

              <a
                href="https://landrecords.karnataka.gov.in/service2/"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between p-1.5 rounded bg-[#161618] hover:bg-zinc-800 text-zinc-300 transition"
              >
                <span>Bhoomi Online RTC / Pahani</span>
                <ExternalLink className="w-3 h-3 text-zinc-500" />
              </a>

              <a
                href="https://play.google.com/store/apps/details?id=com.ksrsac.dishaank"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between p-1.5 rounded bg-[#161618] hover:bg-zinc-800 text-zinc-300 transition"
              >
                <span>Dishaank Survey Number App</span>
                <ExternalLink className="w-3 h-3 text-zinc-500" />
              </a>

              <a
                href="https://www.rajakaluve.org/"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between p-1.5 rounded bg-[#161618] hover:bg-zinc-800 text-zinc-300 transition"
              >
                <span>Rajakaluve Encroachment Checker</span>
                <ExternalLink className="w-3 h-3 text-zinc-500" />
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}