"use client";

import React from "react";
import { X, Navigation, Building2, Route, Droplets, Network, TrainFront, Trees, Landmark } from "lucide-react";
import { InspectorData } from "@/types/map";

interface DigitalTwinInspectorProps {
  data: InspectorData | null;
  onClose: () => void;
  onFocus: (lat: number, lon: number, height?: number) => void;
  onAdoptAsPlot?: () => void;
}

export default function DigitalTwinInspector({
  data,
  onClose,
  onFocus,
  onAdoptAsPlot
}: DigitalTwinInspectorProps) {
  if (!data) return null;

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case "Building":
      case "Skyscraper":
      case "Civic Structure":
        return <Building2 className="w-4 h-4 text-amber-400" />;
      case "Namma Metro":
      case "Metro Station":
        return <TrainFront className="w-4 h-4 text-purple-400" />;
      case "Elevated Expressway":
      case "Flyover":
        return <Route className="w-4 h-4 text-orange-400" />;
      case "Park":
      case "Urban Green Space":
      case "Botanical Garden":
        return <Trees className="w-4 h-4 text-emerald-400" />;
      case "Lake Basin":
      case "Water Body":
        return <Droplets className="w-4 h-4 text-sky-400" />;
      case "Stormwater Drain":
        return <Network className="w-4 h-4 text-cyan-400" />;
      case "Municipal Ward":
      case "BBMP Ward":
        return <Landmark className="w-4 h-4 text-indigo-400" />;
      default:
        return <Building2 className="w-4 h-4 text-zinc-400" />;
    }
  };

  return (
    <div className="absolute top-16 left-4 sm:left-88 z-30 w-80 bg-[#18181b]/95 backdrop-blur border border-[#333338] rounded-lg shadow-2xl p-4 text-zinc-200 select-none animate-in fade-in slide-in-from-top-2 duration-150">
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-[#2d2d33] pb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <div className="p-1.5 rounded bg-zinc-800/80 shrink-0">
            {getCategoryIcon(data.category)}
          </div>
          <div className="min-w-0">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 block truncate">
              {data.category}
            </span>
            <h3 className="font-semibold text-sm text-zinc-100 truncate">
              {data.title}
            </h3>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-1 text-zinc-400 hover:text-white rounded hover:bg-zinc-800 transition shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 gap-2 my-3">
        {data.height !== undefined && (
          <div className="bg-[#222226] border border-[#2d2d33] p-2 rounded">
            <span className="text-[10px] text-zinc-400 block">Structure Height</span>
            <span className="font-semibold text-sm text-zinc-100">
              {Math.round(data.height)} m
            </span>
          </div>
        )}

        {data.floors !== undefined && (
          <div className="bg-[#222226] border border-[#2d2d33] p-2 rounded">
            <span className="text-[10px] text-zinc-400 block">Estimated Storeys</span>
            <span className="font-semibold text-sm text-zinc-100">
              {data.floors} floors
            </span>
          </div>
        )}

        <div className="bg-[#222226] border border-[#2d2d33] p-2 rounded">
          <span className="text-[10px] text-zinc-400 block">Coordinates</span>
          <span className="font-mono text-xs text-zinc-200 truncate block">
            {data.lat.toFixed(4)}°, {data.lon.toFixed(4)}°
          </span>
        </div>

        <div className="bg-[#222226] border border-[#2d2d33] p-2 rounded">
          <span className="text-[10px] text-zinc-400 block">Bengaluru Plateau</span>
          <span className="font-semibold text-xs text-emerald-400 block">
            ~920m WGS84
          </span>
        </div>
      </div>

      {/* Details List */}
      {data.details && Object.keys(data.details).length > 0 && (
        <div className="space-y-1 text-xs border-t border-[#2d2d33] pt-2 mb-3">
          {Object.entries(data.details).map(([key, value]) => (
            <div key={key} className="flex justify-between items-center py-0.5">
              <span className="text-zinc-400">{key}:</span>
              <span className="text-zinc-200 font-medium truncate max-w-[170px] text-right">
                {value}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Actions */}
      <div className="grid grid-cols-2 gap-2 mt-2">
        <button
          onClick={() => onFocus(data.lat, data.lon, Math.max(500, (data.height || 25) * 4))}
          className="flex items-center justify-center gap-1.5 py-1.5 bg-zinc-800 hover:bg-zinc-700 border border-[#3f3f46] text-xs font-medium text-zinc-100 rounded transition cursor-pointer"
        >
          <Navigation className="w-3.5 h-3.5 text-sky-400" />
          Focus Camera
        </button>

        {onAdoptAsPlot && (
          <button
            onClick={onAdoptAsPlot}
            className="flex items-center justify-center gap-1.5 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-xs font-semibold text-amber-300 rounded transition cursor-pointer"
          >
            <span>📐 Build on Plot</span>
          </button>
        )}
      </div>
    </div>
  );
}
