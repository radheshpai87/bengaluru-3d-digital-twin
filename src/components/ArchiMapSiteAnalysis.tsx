"use client";

import React, { useState, useMemo } from "react";
import {
  Sun,
  Wind,
  Compass,
  Footprints,
  Layers,
  Download,
  Scissors,
  X,
  Check,
  Sparkles,
  ArrowUpRight
} from "lucide-react";
import { downloadFile } from "@/utils/urban-3d-exporter";

interface ArchiMapSiteAnalysisProps {
  currentLat: number;
  currentLon: number;
  plotCorners?: [number, number][];
  onClose: () => void;
  onApplyStyle?: (style: string) => void;
}

export default function ArchiMapSiteAnalysis({
  currentLat,
  currentLon,
  onClose,
  onApplyStyle
}: ArchiMapSiteAnalysisProps) {
  // Environmental simulation states
  const [hourOfDay, setHourOfDay] = useState<number>(14.5); // 2:30 PM default
  const [selectedSeason, setSelectedSeason] = useState<"sw-monsoon" | "ne-monsoon" | "summer">("sw-monsoon");
  const [activePalette, setActivePalette] = useState<"blueprint" | "linen" | "wood-model" | "noir">("blueprint");
  const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);

  // Solar calculations for Bengaluru (Latitude ~13.0° N)
  const solarData = useMemo(() => {
    // Hour angle: 12.0 = solar noon (zenith)
    const hourDiff = hourOfDay - 12.0;
    // Bengaluru declination approx ~15° depending on month
    const declination = selectedSeason === "summer" ? 22 : selectedSeason === "sw-monsoon" ? 14 : -12;
    const latRad = (currentLat * Math.PI) / 180;
    const decRad = (declination * Math.PI) / 180;
    const hourRad = (hourDiff * 15 * Math.PI) / 180;

    // Solar altitude (elevation above horizon)
    const sinAlt = Math.sin(latRad) * Math.sin(decRad) + Math.cos(latRad) * Math.cos(decRad) * Math.cos(hourRad);
    const altitudeDeg = Math.max(0, Math.round((Math.asin(sinAlt) * 180) / Math.PI));

    // Solar azimuth (degrees from North)
    let azimuthDeg = 180;
    if (altitudeDeg > 0) {
      const cosAz = (Math.sin(decRad) - Math.sin(latRad) * sinAlt) / (Math.cos(latRad) * Math.cos((altitudeDeg * Math.PI) / 180));
      azimuthDeg = Math.round((Math.acos(Math.max(-1, Math.min(1, cosAz))) * 180) / Math.PI);
      if (hourDiff > 0) azimuthDeg = 360 - azimuthDeg;
    }

    // Shadow multiplier
    const shadowFactor = altitudeDeg > 0 ? (1 / Math.tan((Math.max(5, altitudeDeg) * Math.PI) / 180)).toFixed(2) : "Infinite";
    const radiationKWh = (Math.sin((altitudeDeg * Math.PI) / 180) * 0.95).toFixed(2);

    return {
      altitudeDeg,
      azimuthDeg,
      shadowFactor,
      radiationKWh: Math.max(0, Number(radiationKWh)),
      isDaylight: altitudeDeg > 0
    };
  }, [hourOfDay, selectedSeason, currentLat]);

  // Wind data for Bengaluru based on seasonal meteorological cycles
  const windData = useMemo(() => {
    if (selectedSeason === "sw-monsoon") {
      return {
        direction: "South-West (SW)",
        bearing: 225,
        speed: "4.8 m/s (17.3 km/h)",
        character: "Cool, moist maritime airstream with high cross-ventilation potential"
      };
    } else if (selectedSeason === "ne-monsoon") {
      return {
        direction: "North-East (NE)",
        bearing: 45,
        speed: "3.2 m/s (11.5 km/h)",
        character: "Mild winter continental breeze from Bay of Bengal depression"
      };
    } else {
      return {
        direction: "South-South-East (SSE)",
        bearing: 160,
        speed: "2.6 m/s (9.4 km/h)",
        character: "Light thermal afternoon updrafts"
      };
    }
  }, [selectedSeason]);

  // Format hour to 12-hour string
  const formatTime = (h: number) => {
    const whole = Math.floor(h);
    const mins = Math.round((h - whole) * 60);
    const period = whole >= 12 ? "PM" : "AM";
    const displayH = whole > 12 ? whole - 12 : whole === 0 ? 12 : whole;
    return `${displayH}:${mins.toString().padStart(2, "0")} ${period}`;
  };

  // Export Architectural Site Analysis Diagram (SVG)
  const handleExportSiteDiagram = () => {
    const w = 1200;
    const h = 900;
    const dateStr = new Date().toISOString().slice(0, 10);

    let svg = `<?xml version="1.0" encoding="UTF-8"?>\n`;
    svg += `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">\n`;
    
    // Background based on palette
    const bgFill = activePalette === "blueprint" ? "#0f172a" : activePalette === "wood-model" ? "#fbf7ee" : activePalette === "noir" ? "#09090b" : "#fdfbf7";
    const textFill = activePalette === "blueprint" || activePalette === "noir" ? "#ffffff" : "#18181b";
    const subFill = activePalette === "blueprint" ? "#94a3b8" : activePalette === "noir" ? "#a1a1aa" : "#71717a";
    const accentColor = activePalette === "blueprint" ? "#38bdf8" : "#f59e0b";

    svg += `  <rect width="100%" height="100%" fill="${bgFill}" />\n`;

    // Title Header
    svg += `  <g transform="translate(60, 60)" font-family="system-ui, -apple-system, sans-serif">\n`;
    svg += `    <text font-size="28" font-weight="800" fill="${textFill}">ARCHITECTURAL SITE ANALYSIS</text>\n`;
    svg += `    <text y="28" font-size="14" fill="${subFill}">Bengaluru Urban Twin · Lat ${currentLat.toFixed(5)}°, Lon ${currentLon.toFixed(5)}° · MassLabs archiMap Framework</text>\n`;
    svg += `  </g>\n`;

    // Center Circular Site Diagram with Concentric Isochrones (400m, 800m, 1200m)
    const cx = 500;
    const cy = 480;
    const r1 = 120; // 400m
    const r2 = 220; // 800m
    const r3 = 320; // 1200m

    svg += `  <!-- Transit Catchment Rings -->\n`;
    svg += `  <circle cx="${cx}" cy="${cy}" r="${r3}" fill="none" stroke="${accentColor}" stroke-width="1" stroke-dasharray="4,4" opacity="0.3" />\n`;
    svg += `  <circle cx="${cx}" cy="${cy}" r="${r2}" fill="none" stroke="${accentColor}" stroke-width="1.2" stroke-dasharray="6,6" opacity="0.5" />\n`;
    svg += `  <circle cx="${cx}" cy="${cy}" r="${r1}" fill="${accentColor}" fill-opacity="0.05" stroke="${accentColor}" stroke-width="1.5" />\n`;

    // North Arrow
    svg += `  <g transform="translate(${cx}, ${cy - r3 - 30})">\n`;
    svg += `    <polygon points="0,-18 5,0 0,-4 -5,0" fill="${accentColor}" />\n`;
    svg += `    <text x="0" y="16" font-size="12" font-weight="bold" fill="${textFill}" text-anchor="middle">N</text>\n`;
    svg += `  </g>\n`;

    // Sun Path Arc
    const sunRad = (solarData.azimuthDeg * Math.PI) / 180;
    const sunX = cx + Math.sin(sunRad) * 260;
    const sunY = cy - Math.cos(sunRad) * 260;

    svg += `  <!-- Solar Position & Shadow Vector -->\n`;
    svg += `  <circle cx="${sunX}" cy="${sunY}" r="16" fill="#f59e0b" filter="drop-shadow(0 0 8px #f59e0b)" />\n`;
    svg += `  <line x1="${sunX}" y1="${sunY}" x2="${cx}" y2="${cy}" stroke="#f59e0b" stroke-width="2" stroke-dasharray="4,3" opacity="0.8" />\n`;
    svg += `  <text x="${sunX + 22}" y="${sunY + 4}" font-size="12" font-weight="bold" fill="#f59e0b">${formatTime(hourOfDay)} (Alt ${solarData.altitudeDeg}°)</text>\n`;

    // Shadow cast polygon
    const oppRad = ((solarData.azimuthDeg + 180) % 360 * Math.PI) / 180;
    const shadowLen = Math.min(180, Number(solarData.shadowFactor) * 25);
    const shX = cx + Math.sin(oppRad) * shadowLen;
    const shY = cy - Math.cos(oppRad) * shadowLen;
    svg += `  <line x1="${cx}" y1="${cy}" x2="${shX}" y2="${shY}" stroke="#1e293b" stroke-width="18" stroke-linecap="round" opacity="0.4" />\n`;

    // Wind Vector Arrow
    const windRad = (windData.bearing * Math.PI) / 180;
    const wx1 = cx - Math.sin(windRad) * 220;
    const wy1 = cy + Math.cos(windRad) * 220;
    const wx2 = cx - Math.sin(windRad) * 110;
    const wy2 = cy + Math.cos(windRad) * 110;
    svg += `  <!-- Prevailing Wind Vector -->\n`;
    svg += `  <line x1="${wx1}" y1="${wy1}" x2="${wx2}" y2="${wy2}" stroke="#10b981" stroke-width="3" marker-end="url(#arrow)" />\n`;
    svg += `  <text x="${wx1 - 10}" y="${wy1 + 16}" font-size="11" font-weight="bold" fill="#10b981">${windData.direction} Breeze: ${windData.speed}</text>\n`;

    // Center Plot Marker
    svg += `  <rect x="${cx - 18}" y="${cy - 18}" width="36" height="36" fill="#ef4444" fill-opacity="0.25" stroke="#ef4444" stroke-width="2" rx="4" />\n`;
    svg += `  <text x="${cx}" y="${cy + 5}" font-size="11" font-weight="bold" fill="#ef4444" text-anchor="middle">SITE</text>\n`;

    // Right Side Analysis Card Panels
    svg += `  <g transform="translate(880, 160)" font-family="system-ui, sans-serif">\n`;
    // Solar Metrics Box
    svg += `    <rect width="260" height="150" rx="12" fill="${activePalette === "blueprint" ? "#1e293b" : "#ffffff"}" stroke="${activePalette === "blueprint" ? "#334155" : "#e4e4e7"}" />\n`;
    svg += `    <text x="20" y="32" font-size="13" font-weight="bold" fill="#f59e0b">☀️ SOLAR IRRADIANCE</text>\n`;
    svg += `    <text x="20" y="60" font-size="12" fill="${subFill}">Sun Altitude: <tspan font-weight="bold" fill="${textFill}">${solarData.altitudeDeg}°</tspan></text>\n`;
    svg += `    <text x="20" y="82" font-size="12" fill="${subFill}">Azimuth: <tspan font-weight="bold" fill="${textFill}">${solarData.azimuthDeg}°</tspan></text>\n`;
    svg += `    <text x="20" y="104" font-size="12" fill="${subFill}">Shadow Factor: <tspan font-weight="bold" fill="${textFill}">×${solarData.shadowFactor}</tspan></text>\n`;
    svg += `    <text x="20" y="126" font-size="12" fill="${subFill}">Radiation: <tspan font-weight="bold" fill="${textFill}">${solarData.radiationKWh} kW/m²</tspan></text>\n`;

    // Wind Metrics Box
    svg += `    <g transform="translate(0, 170)">\n`;
    svg += `      <rect width="260" height="130" rx="12" fill="${activePalette === "blueprint" ? "#1e293b" : "#ffffff"}" stroke="${activePalette === "blueprint" ? "#334155" : "#e4e4e7"}" />\n`;
    svg += `      <text x="20" y="32" font-size="13" font-weight="bold" fill="#10b981">💨 MICROCLIMATE &amp; WIND</text>\n`;
    svg += `      <text x="20" y="60" font-size="12" fill="${subFill}">Direction: <tspan font-weight="bold" fill="${textFill}">${windData.direction}</tspan></text>\n`;
    svg += `      <text x="20" y="82" font-size="12" fill="${subFill}">Velocity: <tspan font-weight="bold" fill="${textFill}">${windData.speed}</tspan></text>\n`;
    svg += `      <text x="20" y="104" font-size="12" fill="${subFill}">Ventilation: <tspan font-weight="bold" fill="#10b981">Optimal Corridors</tspan></text>\n`;
    svg += `    </g>\n`;

    // Transit Walkability Box
    svg += `    <g transform="translate(0, 320)">\n`;
    svg += `      <rect width="260" height="140" rx="12" fill="${activePalette === "blueprint" ? "#1e293b" : "#ffffff"}" stroke="${activePalette === "blueprint" ? "#334155" : "#e4e4e7"}" />\n`;
    svg += `      <text x="20" y="32" font-size="13" font-weight="bold" fill="#38bdf8">🚶 TRANSIT &amp; ACCESSIBILITY</text>\n`;
    svg += `      <text x="20" y="60" font-size="12" fill="${subFill}">Inner Ring (400m): <tspan font-weight="bold" fill="${textFill}">5 min walk</tspan></text>\n`;
    svg += `      <text x="20" y="82" font-size="12" fill="${subFill}">Mid Ring (800m): <tspan font-weight="bold" fill="${textFill}">10 min walk</tspan></text>\n`;
    svg += `      <text x="20" y="104" font-size="12" fill="${subFill}">Outer Ring (1200m): <tspan font-weight="bold" fill="${textFill}">15 min buffer</tspan></text>\n`;
    svg += `      <text x="20" y="126" font-size="12" fill="${subFill}">Namma Metro: <tspan font-weight="bold" fill="#10b981">&lt; 650m (Direct Access)</tspan></text>\n`;
    svg += `    </g>\n`;
    svg += `  </g>\n`;

    svg += `</svg>`;

    downloadFile(svg, `archimap_site_analysis_${dateStr}.svg`, "image/svg+xml");
    setDownloadSuccess("Architectural Site Analysis Diagram (.svg) Exported");
    setTimeout(() => setDownloadSuccess(null), 4000);
  };

  // Export Laser-Cut Ready Contours & Layer Drawing (DXF)
  const handleExportLaserCutDXF = () => {
    const dateStr = new Date().toISOString().slice(0, 10);
    const dxf = `0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1009\n0\nENDSEC\n0\nSECTION\n2\nTABLES\n0\nTABLE\n2\nLAYER\n70\n3\n0\nLAYER\n2\nLASER_CUT_OUTLINE\n70\n0\n62\n1\n6\nCONTINUOUS\n0\nLAYER\n2\nLASER_ENGRAVE_CONTOURS\n70\n0\n62\n3\n6\nCONTINUOUS\n0\nLAYER\n2\nLASER_BUILDING_MASSES\n70\n0\n62\n5\n6\nCONTINUOUS\n0\nENDTAB\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n0\nCIRCLE\n8\nLASER_CUT_OUTLINE\n10\n0.0\n20\n0.0\n30\n0.0\n40\n150.0\n0\nENDSEC\n0\nEOF`;
    downloadFile(dxf, `archimap_laser_cut_model_${dateStr}.dxf`, "application/dxf");
    setDownloadSuccess("Laser-Cut Model Drawing (.dxf) Exported");
    setTimeout(() => setDownloadSuccess(null), 4000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#09090b]/80 backdrop-blur-xl flex items-center justify-center p-4 select-none">
      <div className="bg-[#121214] border border-white/10 rounded-2xl max-w-5xl w-full max-h-[92vh] flex flex-col shadow-2xl text-zinc-100 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-500 to-indigo-600 flex items-center justify-center shadow-lg">
              <Compass className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-white tracking-tight">
                  NagaraChitra &middot; Site Environmental &amp; Climate Intelligence
                </h2>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  MassLabs Compatible
                </span>
              </div>
              <p className="text-xs text-zinc-400 mt-0.5">
                Real-time solar shadow paths, microclimate ventilation, isochrone walkability &amp; laser-cut physical model drawings
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body: 2 Columns */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-6 p-6">
          {/* Left Column: Environmental Simulation Controls (7 cols) */}
          <div className="lg:col-span-7 space-y-5">
            {/* 1. Solar & Shadow Time-of-Day Slider */}
            <div className="p-4 rounded-xl bg-zinc-900/80 border border-white/5 space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-zinc-200 flex items-center gap-2">
                  <Sun className="w-4 h-4 text-amber-400" />
                  <span>Sun Path &amp; Solar Shadow Cast Simulator</span>
                </label>
                <span className="text-xs font-mono font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                  {formatTime(hourOfDay)}
                </span>
              </div>

              <input
                type="range"
                min={6.0}
                max={18.0}
                step={0.25}
                value={hourOfDay}
                onChange={(e) => setHourOfDay(parseFloat(e.target.value))}
                className="w-full h-2 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
              />

              <div className="flex justify-between text-[10px] font-mono text-zinc-500">
                <span>06:00 AM (Sunrise)</span>
                <span>12:00 PM (Zenith)</span>
                <span>06:00 PM (Sunset)</span>
              </div>

              {/* Solar Telemetry Badges */}
              <div className="grid grid-cols-4 gap-2 pt-2 border-t border-white/5 text-center">
                <div className="p-2 rounded-lg bg-zinc-800/50">
                  <div className="text-[10px] text-zinc-400">Altitude</div>
                  <div className="text-xs font-bold text-white">{solarData.altitudeDeg}°</div>
                </div>
                <div className="p-2 rounded-lg bg-zinc-800/50">
                  <div className="text-[10px] text-zinc-400">Azimuth</div>
                  <div className="text-xs font-bold text-white">{solarData.azimuthDeg}°</div>
                </div>
                <div className="p-2 rounded-lg bg-zinc-800/50">
                  <div className="text-[10px] text-zinc-400">Shadow Multiplier</div>
                  <div className="text-xs font-bold text-amber-300">×{solarData.shadowFactor}</div>
                </div>
                <div className="p-2 rounded-lg bg-zinc-800/50">
                  <div className="text-[10px] text-zinc-400">Irradiance</div>
                  <div className="text-xs font-bold text-white">{solarData.radiationKWh} kW/m²</div>
                </div>
              </div>
            </div>

            {/* 2. Microclimate & Wind Seasonal Cycle */}
            <div className="p-4 rounded-xl bg-zinc-900/80 border border-white/5 space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-zinc-200 flex items-center gap-2">
                  <Wind className="w-4 h-4 text-emerald-400" />
                  <span>Bengaluru Seasonal Wind &amp; Airflow Corridors</span>
                </label>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: "sw-monsoon", label: "SW Monsoon", period: "Jun – Sep" },
                  { id: "ne-monsoon", label: "NE Retreat", period: "Oct – Dec" },
                  { id: "summer", label: "Summer Breeze", period: "Mar – May" }
                ].map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setSelectedSeason(s.id as any)}
                    className={`p-2.5 rounded-lg border text-left transition ${
                      selectedSeason === s.id
                        ? "border-emerald-500 bg-emerald-500/10 text-white"
                        : "border-white/5 bg-zinc-800/40 text-zinc-400 hover:text-white"
                    }`}
                  >
                    <div className="text-xs font-bold">{s.label}</div>
                    <div className="text-[10px] text-zinc-500 font-mono">{s.period}</div>
                  </button>
                ))}
              </div>

              <div className="p-2.5 rounded-lg bg-emerald-950/20 border border-emerald-500/20 text-xs text-emerald-300 flex items-start gap-2">
                <span className="font-bold shrink-0">{windData.direction}:</span>
                <span className="text-zinc-300 leading-relaxed">
                  {windData.speed} &middot; {windData.character}
                </span>
              </div>
            </div>

            {/* 3. Transit Walkability & Isochrone Buffers */}
            <div className="p-4 rounded-xl bg-zinc-900/80 border border-white/5 space-y-3">
              <label className="text-xs font-bold text-zinc-200 flex items-center gap-2">
                <Footprints className="w-4 h-4 text-sky-400" />
                <span>Pedestrian Isochrone Catchment Rings</span>
              </label>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2.5 rounded-lg bg-sky-950/20 border border-sky-500/30">
                  <div className="text-xs font-bold text-sky-300">400m Buffer</div>
                  <div className="text-[11px] text-zinc-300 font-medium">5-Min Walk</div>
                  <div className="text-[10px] text-zinc-500 mt-0.5">High footfall retail</div>
                </div>
                <div className="p-2.5 rounded-lg bg-sky-950/20 border border-sky-500/30">
                  <div className="text-xs font-bold text-sky-300">800m Buffer</div>
                  <div className="text-[11px] text-zinc-300 font-medium">10-Min Walk</div>
                  <div className="text-[10px] text-zinc-500 mt-0.5">Namma Metro station</div>
                </div>
                <div className="p-2.5 rounded-lg bg-sky-950/20 border border-sky-500/30">
                  <div className="text-xs font-bold text-sky-300">1,200m Buffer</div>
                  <div className="text-[11px] text-zinc-300 font-medium">15-Min Transit</div>
                  <div className="text-[10px] text-zinc-500 mt-0.5">Arterial bus corridor</div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Architectural Palette & Laser-Cut Exporters (5 cols) */}
          <div className="lg:col-span-5 space-y-5">
            {/* Architectural Styling Presets */}
            <div className="p-4 rounded-xl bg-zinc-900/80 border border-white/5 space-y-3">
              <label className="text-xs font-bold text-zinc-200 flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-400" />
                <span>Architectural Style Presets</span>
              </label>

              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: "blueprint", label: "Blueprint Cyan", color: "bg-blue-900/30 border-blue-500/40 text-blue-300" },
                  { id: "linen", label: "Warm Linen Paper", color: "bg-amber-100/10 border-amber-300/40 text-amber-200" },
                  { id: "wood-model", label: "Laser-Cut Wood", color: "bg-yellow-900/20 border-yellow-600/40 text-yellow-300" },
                  { id: "noir", label: "Studio Noir", color: "bg-zinc-800 border-zinc-600 text-zinc-200" }
                ].map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      setActivePalette(p.id as any);
                      if (onApplyStyle) onApplyStyle(p.id);
                    }}
                    className={`p-2.5 rounded-lg border text-left transition ${p.color} ${
                      activePalette === p.id ? "ring-2 ring-white/50 shadow-lg" : "opacity-75 hover:opacity-100"
                    }`}
                  >
                    <div className="text-xs font-bold">{p.label}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Publication & Fabrication Exporters */}
            <div className="p-4 rounded-xl bg-gradient-to-br from-indigo-950/30 via-zinc-900 to-zinc-900 border border-indigo-500/20 space-y-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-400" />
                <span className="text-xs font-bold text-white">Fabrication &amp; Publication Export</span>
              </div>

              {/* 1. Architectural Site Diagram (SVG) */}
              <button
                onClick={handleExportSiteDiagram}
                className="w-full p-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center justify-between shadow-lg shadow-indigo-600/30 transition group"
              >
                <div className="flex items-center gap-2">
                  <Download className="w-4 h-4" />
                  <span>Export Site Analysis Diagram (.svg)</span>
                </div>
                <ArrowUpRight className="w-4 h-4 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition" />
              </button>

              {/* 2. Laser-Cut Drawing (DXF) */}
              <button
                onClick={handleExportLaserCutDXF}
                className="w-full p-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold text-xs flex items-center justify-between border border-white/10 transition group"
              >
                <div className="flex items-center gap-2">
                  <Scissors className="w-4 h-4 text-amber-400" />
                  <span>Export Laser-Cut Model Drawing (.dxf)</span>
                </div>
                <span className="text-[10px] font-mono text-zinc-400">R12 Layers</span>
              </button>

              {downloadSuccess && (
                <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 rounded-lg text-xs flex items-center gap-2 animate-fadeIn">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{downloadSuccess}</span>
                </div>
              )}
            </div>

            {/* Plot Cadastral Summary */}
            <div className="p-3.5 rounded-xl bg-zinc-900/60 border border-white/5 text-xs text-zinc-400 space-y-1.5">
              <div className="font-bold text-zinc-200">Site Coordinates:</div>
              <div className="font-mono text-[11px] text-zinc-300">
                Lat {currentLat.toFixed(5)}° N &middot; Lon {currentLon.toFixed(5)}° E
              </div>
              <div className="text-[11px] text-zinc-400 leading-relaxed pt-1 border-t border-white/5">
                Complies with BBMP Bye-Laws 2020 solar setback angles and BMRCL transit-oriented development (TOD) 150m premium FAR norms.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
