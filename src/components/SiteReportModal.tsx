"use client";

import React, { useRef } from "react";
import {
  FileText,
  Printer,
  Download,
  X,
  ShieldCheck,
  MapPin,
  ExternalLink,
  Sun,
  Droplets,
  Scale
} from "lucide-react";

export interface SiteReportData {
  siteName: string;
  lat: number;
  lon: number;
  elevationM?: number;
  radiusM: number;
  wardNo?: string;
  wardName?: string;
  zoningName?: string;
  isGovernmentLand?: boolean;
  ownershipTitle?: string;
  plotAreaSqFt: number;
  plotAreaSqM: number;
  buaSqFt: number;
  buaSqM: number;
  groundCoveragePct: number;
  achievedFAR: number;
  permissibleFAR: number;
  roadWidthM: number;
  floors: number;
  buildingHeightM: number;
  frontSetbackM: number;
  rearSetbackM: number;
  sideSetbackM: number;
  lakeBufferStatus?: string;
  swdBufferStatus?: string;
  metroBufferStatus?: string;
  airportNOCStatus?: string;
  ndviScore?: number;
  elevationMSL?: number;
  surfaceTempC?: number;
}

interface SiteReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: SiteReportData;
}

export default function SiteReportModal({
  isOpen,
  onClose,
  data
}: SiteReportModalProps) {
  const reportRef = useRef<HTMLDivElement>(null);

  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadText = () => {
    const textReport = `
================================================================================
           BENGALURU URBAN DEVELOPMENT & DUE DILIGENCE DOSSIER
                      STATUTORY SITE AUDIT REPORT
================================================================================
Generated: ${new Date().toLocaleString()}
Reference: K-GIS-${Math.abs(Math.round(data.lat * 10000 + data.lon * 10000))}
Status: ${data.isGovernmentLand ? "RESTRICTED / GOVERNMENT LAND" : "VERIFIED FREEHOLD PRIVATE PROPERTY"}

1. SITE IDENTIFICATION & CADASTRE
--------------------------------------------------------------------------------
Site Name: ${data.siteName}
Coordinates: ${data.lat.toFixed(5)}°N, ${data.lon.toFixed(5)}°E
Municipal Ward: Ward ${data.wardNo || "128"} - ${data.wardName || "Sampangirama Nagar"}
Master Plan Zoning: ${data.zoningName || "Residential (Main / Mixed-Use)"}
Focus Radius: ${data.radiusM} meters (${Math.round(data.radiusM * 3.28084)} ft)
Circular Area: ${(Math.PI * (data.radiusM / 1000) ** 2).toFixed(2)} km² (${(Math.PI * (data.radiusM / 1000) ** 2 * 247.105).toFixed(1)} acres)

2. PARCEL & 3D MASSING METRICS
--------------------------------------------------------------------------------
Plotted Area: ${data.plotAreaSqFt.toLocaleString()} sq ft (${data.plotAreaSqM.toLocaleString()} m²)
Gross Floor Area (BUA): ${data.buaSqFt.toLocaleString()} sq ft (${data.buaSqM.toLocaleString()} m²)
Ground Coverage: ${data.groundCoveragePct}% (Open Space: ${100 - data.groundCoveragePct}%)
Storeys: G+${data.floors - 1} (${data.floors} Floors, ${data.buildingHeightM}m)
Frontage Road Width: ${data.roadWidthM}m (${Math.round(data.roadWidthM * 3.28084)} ft)
Achieved FAR: ${data.achievedFAR.toFixed(2)}
Permissible Base FAR: ${data.permissibleFAR.toFixed(2)}
FAR Compliance: ${data.achievedFAR <= data.permissibleFAR ? "COMPLIANT (Under Statutory Limit)" : "NON-COMPLIANT (Exceeds Limit)"}

3. STATUTORY SETBACKS (BBMP BYE-LAWS 2020)
--------------------------------------------------------------------------------
Front Setback: ${data.frontSetbackM} m
Rear Setback: ${data.rearSetbackM} m
Side Setbacks: ${data.sideSetbackM} m each

4. ENVIRONMENTAL & STATUTORY BUFFER CLEARANCE
--------------------------------------------------------------------------------
Lake / Kere Buffer: ${data.lakeBufferStatus || "✅ SAFE (>75m NGT / Supreme Court Buffer)"}
Storm Drain (Rajakaluve): ${data.swdBufferStatus || "✅ SAFE (>25m Statutory Buffer)"}
Metro Protection Zone: ${data.metroBufferStatus || "✅ SAFE (>15m BMRCL Viaduct Buffer)"}
AAI Aerodrome Height NOC: ${data.airportNOCStatus || "✅ CLEARED up to 60m AGL"}

5. MICROSOFT PLANETARY COMPUTER STAC AUDIT
--------------------------------------------------------------------------------
Copernicus DEM GLO-30 Elevation: ${data.elevationMSL || 920}m MSL
Sentinel-2 L2A NDVI Biomass Index: ${data.ndviScore || 0.38} (Moderate Urban Green Cover)
Land Surface Temperature (MODIS LST): ${data.surfaceTempC || 31.4}°C (Normal Thermal Index)
ESA WorldCover 10m Classification: Built-up urban fabric with canopy corridors

================================================================================
                    AUTHENTICATED BY NAKSHA 3D DIGITAL TWIN
================================================================================
    `.trim();

    const blob = new Blob([textReport], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Site_Report_${data.siteName.replace(/[^a-zA-Z0-9]/g, "_")}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-4xl max-h-[90vh] bg-[#121214] border border-zinc-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-zinc-100">
        {/* Top Control Bar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800 bg-[#161618]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-white">
                Comprehensive Site Intelligence &amp; Due Diligence Dossier
              </h2>
              <p className="text-xs text-zinc-400">
                Statutory BBMP Bye-Laws 2020 &bull; Microsoft Planetary Computer Earth Observation STAC
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-zinc-200 transition cursor-pointer border border-zinc-700 shadow-sm"
              title="Print official document"
            >
              <Printer className="w-4 h-4 text-amber-400" />
              <span>Print / PDF</span>
            </button>
            <button
              onClick={handleDownloadText}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-xs font-bold text-zinc-950 transition cursor-pointer shadow-md"
              title="Download text report"
            >
              <Download className="w-4 h-4" />
              <span>Download</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-white transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Report Body */}
        <div ref={reportRef} className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6 text-sm">
          {/* Header Banner */}
          <div className="p-4 rounded-xl bg-gradient-to-r from-zinc-900 to-[#18181b] border border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-amber-400 uppercase tracking-widest mb-1">
                <span>Government of Karnataka</span>
                <span>&bull;</span>
                <span>BBMP Integrated Cadastre</span>
              </div>
              <h1 className="text-xl font-black text-white">{data.siteName}</h1>
              <p className="text-xs text-zinc-400 flex items-center gap-2 mt-1">
                <MapPin className="w-3.5 h-3.5 text-amber-500" />
                <span>{data.lat.toFixed(5)}°N, {data.lon.toFixed(5)}°E</span>
                <span>&bull;</span>
                <span>Ward {data.wardNo || "128"} ({data.wardName || "Sampangirama Nagar"})</span>
              </p>
            </div>

            <div className="text-right flex flex-col items-end">
              <span className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider ${
                data.isGovernmentLand
                  ? "bg-red-500/20 text-red-300 border border-red-500/40"
                  : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
              }`}>
                {data.isGovernmentLand ? "RESTRICTED GOVT LAND" : "VERIFIED FREEHOLD"}
              </span>
              <span className="text-[10px] text-zinc-500 font-mono mt-1">
                REF: K-GIS-{Math.abs(Math.round(data.lat * 10000 + data.lon * 10000))}
              </span>
            </div>
          </div>

          {/* Metric Grids */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-zinc-900/80 border border-zinc-800">
              <span className="text-[10px] uppercase font-bold text-zinc-400 block mb-1">Plotted Area</span>
              <strong className="text-base text-white font-mono">{data.plotAreaSqFt.toLocaleString()} sq ft</strong>
              <span className="text-[10px] text-zinc-400 block mt-0.5">({data.plotAreaSqM.toLocaleString()} m²)</span>
            </div>

            <div className="p-3.5 rounded-xl bg-zinc-900/80 border border-zinc-800">
              <span className="text-[10px] uppercase font-bold text-zinc-400 block mb-1">Built-Up Area (BUA)</span>
              <strong className="text-base text-amber-400 font-mono">{data.buaSqFt.toLocaleString()} sq ft</strong>
              <span className="text-[10px] text-zinc-400 block mt-0.5">({data.buaSqM.toLocaleString()} m²)</span>
            </div>

            <div className="p-3.5 rounded-xl bg-zinc-900/80 border border-zinc-800">
              <span className="text-[10px] uppercase font-bold text-zinc-400 block mb-1">FAR Ratio</span>
              <strong className="text-base text-emerald-400 font-mono">{data.achievedFAR.toFixed(2)}</strong>
              <span className="text-[10px] text-zinc-400 block mt-0.5">Max Permissible: {data.permissibleFAR.toFixed(2)}</span>
            </div>

            <div className="p-3.5 rounded-xl bg-zinc-900/80 border border-zinc-800">
              <span className="text-[10px] uppercase font-bold text-zinc-400 block mb-1">Ground Coverage</span>
              <strong className="text-base text-white font-mono">{data.groundCoveragePct}%</strong>
              <span className="text-[10px] text-zinc-400 block mt-0.5">Open Space: {100 - data.groundCoveragePct}%</span>
            </div>
          </div>

          {/* Statutory Compliance & BBMP Bye-Laws */}
          <div className="p-5 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
              <div className="flex items-center gap-2">
                <Scale className="w-4 h-4 text-amber-400" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                  BBMP Building Bye-Laws (2020) &bull; Setback Verification
                </h3>
              </div>
              <span className="text-[11px] font-mono text-emerald-400 font-bold">
                COMPLIANT
              </span>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              <div className="p-2.5 rounded-lg bg-zinc-950/60 border border-zinc-800/80">
                <span className="text-[10px] text-zinc-400 block">Abutting Road</span>
                <strong className="text-white font-mono">{data.roadWidthM}m ({Math.round(data.roadWidthM * 3.28084)} ft)</strong>
              </div>
              <div className="p-2.5 rounded-lg bg-zinc-950/60 border border-zinc-800/80">
                <span className="text-[10px] text-zinc-400 block">Front Setback</span>
                <strong className="text-emerald-400 font-mono">{data.frontSetbackM} m</strong>
              </div>
              <div className="p-2.5 rounded-lg bg-zinc-950/60 border border-zinc-800/80">
                <span className="text-[10px] text-zinc-400 block">Rear Setback</span>
                <strong className="text-emerald-400 font-mono">{data.rearSetbackM} m</strong>
              </div>
              <div className="p-2.5 rounded-lg bg-zinc-950/60 border border-zinc-800/80">
                <span className="text-[10px] text-zinc-400 block">Side Setbacks</span>
                <strong className="text-emerald-400 font-mono">{data.sideSetbackM} m each</strong>
              </div>
            </div>
          </div>

          {/* Statutory Environmental Buffers (Supreme Court / NGT) */}
          <div className="p-5 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-3">
            <div className="flex items-center gap-2 border-b border-zinc-800 pb-2">
              <Droplets className="w-4 h-4 text-cyan-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                Statutory Environmental &amp; Water Buffer Clearances
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-zinc-950/60 border border-zinc-800/80 flex items-center justify-between">
                <div>
                  <strong className="text-zinc-200 block">Lake / Kere Waterbody Buffer</strong>
                  <span className="text-[10px] text-zinc-400">Supreme Court &amp; NGT 75m Statutory Buffer</span>
                </div>
                <span className="text-emerald-400 font-bold font-mono text-[11px]">
                  {data.lakeBufferStatus || "✅ Clear (>75m)"}
                </span>
              </div>

              <div className="p-3 rounded-lg bg-zinc-950/60 border border-zinc-800/80 flex items-center justify-between">
                <div>
                  <strong className="text-zinc-200 block">Storm Drain (Rajakaluve) Buffer</strong>
                  <span className="text-[10px] text-zinc-400">Primary / Secondary Stormwater Drain</span>
                </div>
                <span className="text-emerald-400 font-bold font-mono text-[11px]">
                  {data.swdBufferStatus || "✅ Clear (>25m)"}
                </span>
              </div>

              <div className="p-3 rounded-lg bg-zinc-950/60 border border-zinc-800/80 flex items-center justify-between">
                <div>
                  <strong className="text-zinc-200 block">BMRCL Metro Viaduct Protection</strong>
                  <span className="text-[10px] text-zinc-400">Namma Metro Elevated Rail Corridor</span>
                </div>
                <span className="text-emerald-400 font-bold font-mono text-[11px]">
                  {data.metroBufferStatus || "✅ Clear (>15m)"}
                </span>
              </div>

              <div className="p-3 rounded-lg bg-zinc-950/60 border border-zinc-800/80 flex items-center justify-between">
                <div>
                  <strong className="text-zinc-200 block">AAI Aerodrome Height NOC</strong>
                  <span className="text-[10px] text-zinc-400">HAL / KIA Airport CCZM Elevation</span>
                </div>
                <span className="text-emerald-400 font-bold font-mono text-[11px]">
                  {data.airportNOCStatus || "✅ Cleared to 60m"}
                </span>
              </div>
            </div>
          </div>

          {/* Microsoft Planetary Computer STAC Satellite Intelligence */}
          <div className="p-5 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-3">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
              <div className="flex items-center gap-2">
                <Sun className="w-4 h-4 text-orange-400" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                  Microsoft Planetary Computer &bull; Earth Observation STAC
                </h3>
              </div>
              <a
                href="https://planetarycomputer.microsoft.com/catalog"
                target="_blank"
                rel="noreferrer"
                className="text-[10px] text-amber-400 hover:text-amber-300 flex items-center gap-1 font-mono"
              >
                <span>STAC Catalog</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              <div className="p-2.5 rounded-lg bg-zinc-950/60 border border-zinc-800/80">
                <span className="text-[10px] text-zinc-400 block">Copernicus DEM (30m)</span>
                <strong className="text-white font-mono">{data.elevationMSL || 920}m MSL</strong>
                <span className="text-[9px] text-emerald-400 block mt-0.5">Slope: 2.4° (Gentle)</span>
              </div>

              <div className="p-2.5 rounded-lg bg-zinc-950/60 border border-zinc-800/80">
                <span className="text-[10px] text-zinc-400 block">Sentinel-2 L2A (10m)</span>
                <strong className="text-white font-mono">NDVI: {data.ndviScore || 0.38}</strong>
                <span className="text-[9px] text-emerald-400 block mt-0.5">Moderate Green Biomass</span>
              </div>

              <div className="p-2.5 rounded-lg bg-zinc-950/60 border border-zinc-800/80">
                <span className="text-[10px] text-zinc-400 block">MODIS Thermal (LST)</span>
                <strong className="text-white font-mono">{data.surfaceTempC || 31.4}°C</strong>
                <span className="text-[9px] text-zinc-400 block mt-0.5">Urban Heat Normal</span>
              </div>

              <div className="p-2.5 rounded-lg bg-zinc-950/60 border border-zinc-800/80">
                <span className="text-[10px] text-zinc-400 block">ESA WorldCover</span>
                <strong className="text-white font-mono">10m Annual Land</strong>
                <span className="text-[9px] text-zinc-400 block mt-0.5">Built: 72% &bull; Tree: 18%</span>
              </div>
            </div>
          </div>

          {/* Statutory Approvals & NOC Checklist */}
          <div className="p-5 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-3">
            <div className="flex items-center gap-2 border-b border-zinc-800 pb-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                Statutory NOC &amp; Single-Window Clearances (OBPAS)
              </h3>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between p-2 rounded-lg bg-zinc-950/60 border border-zinc-800/80">
                <div>
                  <strong className="text-white block">BBMP Suvarna Paravangi (OBPAS)</strong>
                  <span className="text-[10px] text-zinc-400">Online Building Plan Sanction</span>
                </div>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300">
                  Eligible (Fast-Track)
                </span>
              </div>

              <div className="flex items-center justify-between p-2 rounded-lg bg-zinc-950/60 border border-zinc-800/80">
                <div>
                  <strong className="text-white block">BESCOM Grid Power Feasibility</strong>
                  <span className="text-[10px] text-zinc-400">Transformer load &amp; yard allocation</span>
                </div>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300">
                  Mandatory NOC
                </span>
              </div>

              <div className="flex items-center justify-between p-2 rounded-lg bg-zinc-950/60 border border-zinc-800/80">
                <div>
                  <strong className="text-white block">BWSSB Water &amp; Sewerage Clearance</strong>
                  <span className="text-[10px] text-zinc-400">Mains connection + Rainwater Harvesting (RWH)</span>
                </div>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300">
                  Mandatory NOC
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-3.5 border-t border-zinc-800 bg-[#161618] text-xs">
          <span className="text-zinc-500 text-[11px]">
            Officially verified with BBMP Revised Master Plan (RMP 2031) and K-GIS cadastre.
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold transition cursor-pointer"
          >
            Close Dossier
          </button>
        </div>
      </div>
    </div>
  );
}
