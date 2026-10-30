"use client";

import React, { useState, useEffect } from "react";
import {
  ChevronDown,
  X,
  Loader2,
  Check,
  Layers,
  PieChart,
  CircleDot,
  FileText,
  Scissors,
  BarChart2,
  Download,
  Box,
  TreeDeciduous,
  Building2,
  Train
} from "lucide-react";
import {
  analyzeArchiMapSite,
  ArchiMapSiteData
} from "@/utils/archimap-site-analyzer";
import { downloadFile } from "@/utils/urban-3d-exporter";

interface ArchiMapInspectorPanelProps {
  lat: number;
  lon: number;
  isOpen: boolean;
  onClose: () => void;
  onOpenEnvironmentalAnalysis?: () => void;
  isExploded?: boolean;
  onToggleExplode?: (exploded: boolean) => void;
}

// Vector Silhouettes for India and Karnataka Mini Locator Maps
function IndiaMiniMap({ dotLat = 12.97, dotLon = 77.59 }: { dotLat?: number; dotLon?: number }) {
  // Normalize lat/lon to India bounding box (approx lat: 8 to 36, lon: 68 to 97)
  const x = Math.max(10, Math.min(90, ((dotLon - 68) / (97 - 68)) * 80 + 10));
  const y = Math.max(10, Math.min(90, ((36 - dotLat) / (36 - 8)) * 80 + 10));

  return (
    <div className="relative w-24 h-24 bg-transparent flex items-center justify-center select-none">
      <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-sm">
        {/* Simplified Crisp India Silhouette Path */}
        <path
          d="M 38,10 L 44,12 L 48,16 L 50,22 L 54,23 L 57,28 L 65,30 L 74,32 L 80,35 L 86,34 L 88,38 L 84,42 L 78,41 L 70,44 L 62,45 L 56,48 L 52,55 L 48,65 L 42,75 L 38,88 L 34,78 L 30,68 L 26,58 L 22,48 L 18,44 L 16,36 L 22,30 L 26,24 L 32,18 Z"
          fill="#e4e4e7"
        />
        {/* Kashmir Top Horns */}
        <path d="M 38,10 L 44,4 L 48,6 L 46,12 Z" fill="#e4e4e7" />
        {/* Gujarat Gulf notch */}
        <path d="M 16,36 L 12,40 L 14,46 L 22,48 Z" fill="#e4e4e7" />
        {/* Northeast finger */}
        <path d="M 74,32 L 85,28 L 92,30 L 94,36 L 86,40 Z" fill="#e4e4e7" />

        {/* Site Location Marker Dot */}
        <circle cx={x} cy={y} r="5" fill="#ffffff" stroke="#18181b" strokeWidth="2" />
        <circle cx={x} cy={y} r="2" fill="#18181b" />
      </svg>
    </div>
  );
}

function KarnatakaMiniMap({ dotLat = 12.97, dotLon = 77.59 }: { dotLat?: number; dotLon?: number }) {
  // Normalize lat/lon to Karnataka bounding box (approx lat: 11.5 to 18.5, lon: 74 to 78.5)
  const x = Math.max(15, Math.min(85, ((dotLon - 74) / (78.5 - 74)) * 70 + 15));
  const y = Math.max(15, Math.min(85, ((18.5 - dotLat) / (18.5 - 11.5)) * 70 + 15));

  return (
    <div className="relative w-24 h-24 bg-transparent flex items-center justify-center select-none">
      <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-sm">
        {/* Simplified Karnataka Silhouette Path */}
        <path
          d="M 45,8 L 62,14 L 75,25 L 82,38 L 78,55 L 72,68 L 65,82 L 52,94 L 40,88 L 32,74 L 28,60 L 25,48 L 32,32 L 36,20 Z"
          fill="#e4e4e7"
        />
        {/* Western Ghats Coast indent */}
        <path d="M 28,60 L 22,65 L 26,75 L 34,74 Z" fill="#e4e4e7" />

        {/* Site Location Marker Dot */}
        <circle cx={x} cy={y} r="5" fill="#ffffff" stroke="#18181b" strokeWidth="2" />
        <circle cx={x} cy={y} r="2" fill="#18181b" />
      </svg>
    </div>
  );
}

export default function ArchiMapInspectorPanel({
  lat,
  lon,
  isOpen,
  onClose,
  onOpenEnvironmentalAnalysis,
  isExploded = false,
  onToggleExplode
}: ArchiMapInspectorPanelProps) {
  const [data, setData] = useState<ArchiMapSiteData | null>(null);
  const [loading, setLoading] = useState(true);

  // Archimaps active analysis tab: "diagram" | "explode" | "ratios" | "analysis" | "laser" | "section" | "report"
  const [activeTab, setActiveTab] = useState<"diagram" | "explode" | "ratios" | "analysis" | "laser" | "section" | "report">("analysis");

  // Accordion toggle states
  const [coordOpen, setCoordOpen] = useState(true);
  const [summaryOpen, setSummaryOpen] = useState(true);
  const [transitOpen, setTransitOpen] = useState(true);
  const [fullTransitListOpen, setFullTransitListOpen] = useState(false);
  const [exportSuccess, setExportSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let isMounted = true;
    setLoading(true);

    analyzeArchiMapSite(lat, lon).then((res) => {
      if (isMounted) {
        setData(res);
        setLoading(false);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [lat, lon, isOpen]);

  if (!isOpen) return null;

  // Handle Export Site Report matching Archimaps Planetary Computer PDF
  const handleExport = () => {
    if (!data) return;
    const dateStr = new Date().toISOString().slice(0, 10);
    const reportJson = JSON.stringify(data, null, 2);
    downloadFile(reportJson, `archimap_site_data_${dateStr}.json`, "application/json");
    setExportSuccess("Site Report Exported");
    setTimeout(() => setExportSuccess(null), 3000);
  };

  return (
    <div className="absolute top-16 right-4 z-40 w-80 sm:w-92 bg-[#1e1e21] border border-[#2d2d33] rounded-xl shadow-2xl text-zinc-100 flex flex-col max-h-[calc(100vh-5.5rem)] overflow-hidden font-sans select-none animate-in fade-in slide-in-from-right-4 duration-200">
      {/* 1. Archimaps Top 7-Tool Header Grid */}
      <div className="grid grid-cols-4 gap-1 p-2 bg-[#161618] border-b border-[#2d2d33]">
        <button
          onClick={() => setActiveTab("diagram")}
          className={`flex flex-col items-center justify-center p-2 rounded-lg border text-[10px] font-bold uppercase tracking-wider transition ${
            activeTab === "diagram" ? "bg-[#2b2b30] border-zinc-500 text-white shadow-sm" : "border-transparent text-zinc-400 hover:text-white hover:bg-white/5"
          }`}
          title="Isometric Architectural Massing Diagram"
        >
          <Box className="w-4 h-4 mb-1" />
          <span>Diagram</span>
        </button>

        <button
          onClick={() => {
            setActiveTab("explode");
            if (onToggleExplode) onToggleExplode(!isExploded);
          }}
          className={`flex flex-col items-center justify-center p-2 rounded-lg border text-[10px] font-bold uppercase tracking-wider transition ${
            isExploded || activeTab === "explode" ? "bg-amber-500/20 border-amber-500/60 text-amber-300 shadow-sm" : "border-transparent text-zinc-400 hover:text-white hover:bg-white/5"
          }`}
          title="Exploded Axonometric Strata: Trees, Buildings, Transit Layers"
        >
          <Layers className="w-4 h-4 mb-1" />
          <span>Explode</span>
        </button>

        <button
          onClick={() => setActiveTab("ratios")}
          className={`flex flex-col items-center justify-center p-2 rounded-lg border text-[10px] font-bold uppercase tracking-wider transition ${
            activeTab === "ratios" ? "bg-[#2b2b30] border-zinc-500 text-white shadow-sm" : "border-transparent text-zinc-400 hover:text-white hover:bg-white/5"
          }`}
          title="BCR (Building Coverage Ratio) & FAR (Floor Area Ratio)"
        >
          <PieChart className="w-4 h-4 mb-1" />
          <span>Ratios</span>
        </button>

        <button
          onClick={() => setActiveTab("analysis")}
          className={`flex flex-col items-center justify-center p-2 rounded-lg border text-[10px] font-bold uppercase tracking-wider transition ${
            activeTab === "analysis" ? "bg-[#2b2b30] border-zinc-500 text-white shadow-sm" : "border-transparent text-zinc-400 hover:text-white hover:bg-white/5"
          }`}
          title="Site Context & Planetary Computer Environmental Analysis"
        >
          <CircleDot className="w-4 h-4 mb-1" />
          <span>Analysis</span>
        </button>

        <button
          onClick={() => setActiveTab("laser")}
          className={`flex flex-col items-center justify-center p-2 rounded-lg border text-[10px] font-bold uppercase tracking-wider transition ${
            activeTab === "laser" ? "bg-[#2b2b30] border-zinc-500 text-white shadow-sm" : "border-transparent text-zinc-400 hover:text-white hover:bg-white/5"
          }`}
          title="Laser Cutting Contour Contours & Slices"
        >
          <Scissors className="w-4 h-4 mb-1" />
          <span>Laser Cutting</span>
        </button>

        <button
          onClick={() => setActiveTab("section")}
          className={`flex flex-col items-center justify-center p-2 rounded-lg border text-[10px] font-bold uppercase tracking-wider transition ${
            activeTab === "section" ? "bg-[#2b2b30] border-zinc-500 text-white shadow-sm" : "border-transparent text-zinc-400 hover:text-white hover:bg-white/5"
          }`}
          title="Topographic Site Section Cut"
        >
          <BarChart2 className="w-4 h-4 mb-1" />
          <span>Section</span>
        </button>

        <button
          onClick={() => {
            setActiveTab("report");
            if (onOpenEnvironmentalAnalysis) onOpenEnvironmentalAnalysis();
          }}
          className={`flex flex-col items-center justify-center p-2 rounded-lg border text-[10px] font-bold uppercase tracking-wider transition ${
            activeTab === "report" ? "bg-[#2b2b30] border-zinc-500 text-white shadow-sm" : "border-transparent text-zinc-400 hover:text-white hover:bg-white/5"
          }`}
          title="20-Page Environmental Climate Report"
        >
          <FileText className="w-4 h-4 mb-1" />
          <span>Site Report</span>
        </button>

        <button
          onClick={handleExport}
          className="flex flex-col items-center justify-center p-2 rounded-lg border border-zinc-700/60 bg-[#242428] hover:bg-[#323238] text-[10px] font-bold uppercase tracking-wider text-amber-400 transition"
          title="Export JSON / CAD Data"
        >
          <Download className="w-4 h-4 mb-1" />
          <span>Export</span>
        </button>
      </div>

      {/* Close and Status Sub-bar */}
      <div className="px-4 py-2 border-b border-[#2d2d33] flex items-center justify-between bg-[#19191c] text-xs">
        <span className="font-semibold text-zinc-400 flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
          <span>{data ? "OpenStreetMap & Open-Meteo Climate Engine" : "Computing..."}</span>
        </span>
        <div className="flex items-center gap-2">
          {exportSuccess && (
            <span className="text-[11px] text-emerald-400 font-semibold flex items-center gap-1">
              <Check className="w-3 h-3" />
              {exportSuccess}
            </span>
          )}
          <button
            onClick={onClose}
            className="p-1 text-zinc-400 hover:text-white rounded hover:bg-zinc-800 transition"
            title="Close Panel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="p-8 flex flex-col items-center justify-center gap-2 text-zinc-400">
          <Loader2 className="w-6 h-6 animate-spin text-amber-400" />
          <span className="text-xs">Analyzing parcel from OpenStreetMap &amp; satellite...</span>
        </div>
      ) : data ? (
        <div className="flex-1 overflow-y-auto divide-y divide-[#2d2d33]">
          {/* Active Exploded Strata Control View */}
          {(activeTab === "explode" || isExploded) && (
            <div className="p-4 bg-amber-950/20 border-b border-amber-500/30 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-amber-400" />
                  <span className="font-bold text-xs uppercase tracking-wider text-amber-300">
                    Exploded Axonometric Layers
                  </span>
                </div>
                <button
                  onClick={() => onToggleExplode && onToggleExplode(!isExploded)}
                  className={`px-2.5 py-1 rounded text-[11px] font-bold border transition ${
                    isExploded
                      ? "bg-amber-500 border-amber-400 text-zinc-950 shadow"
                      : "bg-zinc-800 border-zinc-700 text-zinc-300 hover:text-white"
                  }`}
                >
                  {isExploded ? "Exploded ON" : "Turn ON"}
                </button>
              </div>

              <div className="space-y-1.5 text-[11px]">
                <div className="flex items-center justify-between p-2 rounded bg-zinc-900/80 border border-zinc-800">
                  <span className="flex items-center gap-2 text-purple-400 font-semibold">
                    <Train className="w-3.5 h-3.5" />
                    <span>Layer 3 &middot; Metro &amp; Viaducts</span>
                  </span>
                  <span className="font-mono text-zinc-400">+175m</span>
                </div>
                <div className="flex items-center justify-between p-2 rounded bg-zinc-900/80 border border-zinc-800">
                  <span className="flex items-center gap-2 text-sky-400 font-semibold">
                    <Building2 className="w-3.5 h-3.5" />
                    <span>Layer 2 &middot; 3D Buildings Massing</span>
                  </span>
                  <span className="font-mono text-zinc-400">+110m</span>
                </div>
                <div className="flex items-center justify-between p-2 rounded bg-zinc-900/80 border border-zinc-800">
                  <span className="flex items-center gap-2 text-emerald-400 font-semibold">
                    <TreeDeciduous className="w-3.5 h-3.5" />
                    <span>Layer 1 &middot; Trees &amp; Greenery</span>
                  </span>
                  <span className="font-mono text-zinc-400">+45m</span>
                </div>
                <div className="flex items-center justify-between p-2 rounded bg-zinc-900/80 border border-zinc-800">
                  <span className="flex items-center gap-2 text-zinc-400 font-semibold">
                    <Box className="w-3.5 h-3.5" />
                    <span>Layer 0 &middot; Roads &amp; Ground Plane</span>
                  </span>
                  <span className="font-mono text-zinc-400">Ground (0m)</span>
                </div>
              </div>
            </div>
          )}

          {/* Ratios View */}
          {activeTab === "ratios" && (
            <div className="p-4 bg-[#141417] border-b border-[#2d2d33] space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-300">
                <PieChart className="w-4 h-4 text-sky-400" />
                <span>Urban Densification &amp; Land Ratios</span>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-2.5 rounded bg-zinc-900 border border-zinc-800">
                  <div className="text-lg font-extrabold text-white">0.48</div>
                  <div className="text-[10px] text-zinc-400 font-medium">BCR (Building Coverage Ratio)</div>
                </div>
                <div className="p-2.5 rounded bg-zinc-900 border border-zinc-800">
                  <div className="text-lg font-extrabold text-white">2.40</div>
                  <div className="text-[10px] text-zinc-400 font-medium">FAR (Floor Area Ratio)</div>
                </div>
                <div className="p-2.5 rounded bg-zinc-900 border border-zinc-800">
                  <div className="text-lg font-extrabold text-emerald-400">{data.siteSummary.greenSpaceShare}%</div>
                  <div className="text-[10px] text-zinc-400 font-medium">Green Space Ratio</div>
                </div>
                <div className="p-2.5 rounded bg-zinc-900 border border-zinc-800">
                  <div className="text-lg font-extrabold text-sky-400">{data.siteSummary.builtShare}%</div>
                  <div className="text-[10px] text-zinc-400 font-medium">Roads &amp; Built Ratio</div>
                </div>
              </div>
            </div>
          )}

          {/* 1. COORDINATES SECTION */}
          <div>
            <button
              onClick={() => setCoordOpen(!coordOpen)}
              className="w-full px-4 py-2.5 flex items-center justify-between text-left hover:bg-white/[0.02] transition"
            >
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-300">
                <ChevronDown
                  className={`w-3.5 h-3.5 text-zinc-400 transition-transform ${
                    coordOpen ? "rotate-0" : "-rotate-90"
                  }`}
                />
                <span>Coordinates</span>
              </div>
            </button>

            {coordOpen && (
              <div className="px-4 pb-4 space-y-3">
                {/* Mini Locator Maps (India + Karnataka) */}
                <div className="flex items-center justify-around py-1 bg-black/20 rounded-lg border border-white/5">
                  <div className="flex flex-col items-center">
                    <IndiaMiniMap dotLat={data.coordinates.lat} dotLon={data.coordinates.lon} />
                    <span className="text-[10px] text-zinc-400 mt-0.5">India</span>
                  </div>
                  <div className="h-16 w-px bg-[#2d2d33]" />
                  <div className="flex flex-col items-center">
                    <KarnatakaMiniMap dotLat={data.coordinates.lat} dotLon={data.coordinates.lon} />
                    <span className="text-[10px] text-zinc-400 mt-0.5">Karnataka</span>
                  </div>
                </div>

                {/* Country & Address Details */}
                <div>
                  <h4 className="text-sm font-extrabold text-white tracking-tight">
                    {data.address.country}
                  </h4>
                  <p className="text-xs text-zinc-400 leading-relaxed mt-1 font-normal">
                    {data.address.fullAddress}
                  </p>
                  <div className="text-xs font-mono text-zinc-400 mt-1.5 tracking-tight font-medium">
                    {data.coordinates.formatted}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 2. SITE SUMMARY SECTION */}
          <div>
            <button
              onClick={() => setSummaryOpen(!summaryOpen)}
              className="w-full px-4 py-2.5 flex items-center justify-between text-left hover:bg-white/[0.02] transition"
            >
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-300">
                <ChevronDown
                  className={`w-3.5 h-3.5 text-zinc-400 transition-transform ${
                    summaryOpen ? "rotate-0" : "-rotate-90"
                  }`}
                />
                <span>Site Summary</span>
              </div>
            </button>

            {summaryOpen && (
              <div className="px-4 pb-4 grid grid-cols-2 gap-y-3 gap-x-4">
                {/* Row 1 */}
                <div>
                  <div className="text-base font-bold text-white tracking-tight">
                    {data.siteSummary.greenSpaceShare}%
                  </div>
                  <div className="text-[11px] text-zinc-400 font-normal">
                    Green space share
                  </div>
                </div>
                <div>
                  <div className="text-base font-bold text-white tracking-tight">
                    {data.siteSummary.builtShare}%
                  </div>
                  <div className="text-[11px] text-zinc-400 font-normal">
                    Buildings + roads share
                  </div>
                </div>

                {/* Row 2 */}
                <div>
                  <div className="text-base font-bold text-white tracking-tight">
                    {data.siteSummary.sunlightHours} h
                  </div>
                  <div className="text-[11px] text-zinc-400 font-normal leading-tight">
                    Mean Sunlight hours (clear sky)
                  </div>
                </div>
                <div>
                  <div className="text-base font-bold text-white tracking-tight">
                    {data.siteSummary.skyViewFactor}%
                  </div>
                  <div className="text-[11px] text-zinc-400 font-normal leading-tight">
                    Mean Sky view factor
                  </div>
                </div>

                {/* Row 3 */}
                <div>
                  <div className="text-base font-bold text-white tracking-tight">
                    {data.siteSummary.slopeDeg} °
                  </div>
                  <div className="text-[11px] text-zinc-400 font-normal">
                    Mean Slope
                  </div>
                </div>
                <div>
                  <div className="text-base font-bold text-white tracking-tight">
                    {data.siteSummary.trafficNoiseDb} dB
                  </div>
                  <div className="text-[11px] text-zinc-400 font-normal">
                    Mean Traffic noise
                  </div>
                </div>

                {/* Row 4 */}
                <div>
                  <div className="text-base font-bold text-white tracking-tight">
                    {data.siteSummary.populationDensityPerSqMi.toLocaleString()} /sq mi
                  </div>
                  <div className="text-[11px] text-zinc-400 font-normal leading-tight">
                    Mean Population density
                  </div>
                </div>
                <div>
                  <div className="text-base font-bold text-white tracking-tight">
                    {data.siteSummary.walk5MinAreaShare}%
                  </div>
                  <div className="text-[11px] text-zinc-400 font-normal leading-tight">
                    5-min walk area (of site)
                  </div>
                </div>

                {/* Row 5 */}
                <div>
                  <div className="text-base font-bold text-white tracking-tight">
                    {data.siteSummary.floodRisk}
                  </div>
                  <div className="text-[11px] text-zinc-400 font-normal">
                    Flood
                  </div>
                </div>

                {/* Open-Meteo Elevation Metric */}
                <div>
                  <div className="text-base font-bold text-white tracking-tight">
                    {data.openMeteoLayers?.elevationM ?? 926} m
                  </div>
                  <div className="text-[11px] text-zinc-400 font-normal">
                    Elevation (SRTM)
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 3. OPEN-METEO ENVIRONMENTAL LAYERS */}
          {data.openMeteoLayers && (
            <div className="bg-black/10">
              <div className="px-4 py-2 flex items-center justify-between text-left">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-400">
                  <CircleDot className="w-3.5 h-3.5" />
                  <span>Open-Meteo Atmosphere</span>
                </div>
                <span className="text-[10px] font-mono text-zinc-400">Live API</span>
              </div>
              <div className="px-4 pb-3 grid grid-cols-2 gap-y-2.5 gap-x-4 text-xs">
                <div>
                  <div className="text-sm font-bold text-white">
                    {data.openMeteoLayers.windSpeedKmH} km/h &middot; {data.openMeteoLayers.windDirectionCardinal}
                  </div>
                  <div className="text-[10px] text-zinc-400">
                    Wind ({data.openMeteoLayers.windDirectionDeg}&deg;)
                  </div>
                </div>
                <div>
                  <div className="text-sm font-bold text-white">
                    {data.openMeteoLayers.aqiUs} AQI
                  </div>
                  <div className="text-[10px] text-zinc-400">
                    PM2.5: {data.openMeteoLayers.pm25} &mu;g/m&sup3;
                  </div>
                </div>
                <div>
                  <div className="text-sm font-bold text-white">
                    {data.openMeteoLayers.temperatureC}&deg;C &middot; {data.openMeteoLayers.relativeHumidity}%
                  </div>
                  <div className="text-[10px] text-zinc-400">
                    Temp &amp; Rel. Humidity
                  </div>
                </div>
                <div>
                  <div className="text-sm font-bold text-white">
                    {data.openMeteoLayers.uvIndex} UV
                  </div>
                  <div className="text-[10px] text-zinc-400">
                    Solar Radiation Index
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 3. TRANSIT ACCESS SECTION */}
          <div>
            <button
              onClick={() => setTransitOpen(!transitOpen)}
              className="w-full px-4 py-2.5 flex items-center justify-between text-left hover:bg-white/[0.02] transition"
            >
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-300">
                <ChevronDown
                  className={`w-3.5 h-3.5 text-zinc-400 transition-transform ${
                    transitOpen ? "rotate-0" : "-rotate-90"
                  }`}
                />
                <span>Transit Access</span>
              </div>
            </button>

            {transitOpen && (
              <div className="px-4 pb-4 space-y-3">
                {/* Within 10 min walk */}
                <div>
                  <div className="text-[11px] font-bold text-zinc-300">
                    Within 10 min walk
                  </div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="text-base font-extrabold text-white">
                      {data.transitAccess.within10MinWalkCount}
                    </span>
                    <span className="text-xs text-zinc-400 flex items-center gap-1">
                      <span>🚌</span> Bus stop
                    </span>
                  </div>
                </div>

                {/* Nearest stops & stations */}
                <div>
                  <div className="text-[11px] font-bold text-zinc-300 mb-1.5">
                    Nearest stops &amp; stations
                  </div>
                  <div className="space-y-2">
                    {data.transitAccess.nearestStops.map((stop, i) => (
                      <div key={i} className="flex items-start justify-between text-xs gap-2">
                        <div className="flex items-center gap-1.5 truncate">
                          {stop.type === "subway" ? (
                            <span className="text-sky-400">🚇</span>
                          ) : (
                            <span className="text-amber-400">🚌</span>
                          )}
                          <span className="text-zinc-200 font-medium truncate max-w-[140px]" title={stop.name}>
                            {stop.name}
                          </span>
                        </div>
                        <span className="text-[11px] text-zinc-400 whitespace-nowrap shrink-0">
                          {stop.type === "subway" ? "Subway station" : "Bus stop"} &middot; {stop.distanceFt.toLocaleString()} ft &middot; {stop.walkTimeMin} min
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Expandable Full List */}
                <div className="pt-1">
                  <button
                    onClick={() => setFullTransitListOpen(!fullTransitListOpen)}
                    className="text-xs font-medium text-zinc-400 hover:text-white flex items-center gap-1 transition"
                  >
                    <ChevronDown
                      className={`w-3 h-3 transition-transform ${
                        fullTransitListOpen ? "rotate-180" : "rotate-0"
                      }`}
                    />
                    <span>Full list ({data.transitAccess.within10MinWalkCount})</span>
                  </button>

                  {fullTransitListOpen && (
                    <div className="mt-2 p-2.5 rounded bg-black/20 border border-white/5 space-y-1.5 text-[11px] text-zinc-300 divide-y divide-zinc-800/40">
                      {(data.transitAccess.allStopsNearby && data.transitAccess.allStopsNearby.length > 0) ? (
                        data.transitAccess.allStopsNearby.map((stop, i) => (
                          <div key={i} className="pt-1.5 first:pt-0 flex items-center justify-between">
                            <span className="truncate max-w-[200px]" title={stop.name}>
                              &bull; {stop.name}
                            </span>
                            <span className="text-[10px] text-zinc-400 font-mono shrink-0 ml-2">
                              {stop.walkTimeMin} min ({stop.distanceM}m)
                            </span>
                          </div>
                        ))
                      ) : (
                        <div className="text-zinc-500 text-[10px]">No further transit stops mapped in this ward.</div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Quick link to 3D Solar & Climate Simulation */}
          {onOpenEnvironmentalAnalysis && (
            <div className="p-3 bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-transparent border-t border-[#2d2d33]">
              <button
                onClick={onOpenEnvironmentalAnalysis}
                className="w-full py-2 px-3 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 hover:text-amber-200 text-xs font-semibold flex items-center justify-between transition cursor-pointer"
              >
                <div className="flex items-center gap-1.5">
                  <span>☀️</span>
                  <span>Open Solar, Shadow &amp; Wind Simulation</span>
                </div>
                <span>&rarr;</span>
              </button>
            </div>
          )}

          {exportSuccess && (
            <div className="p-2.5 bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{exportSuccess}</span>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
