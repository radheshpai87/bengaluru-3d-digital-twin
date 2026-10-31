"use client";

import React from "react";
import { X, Target, Building2, Ruler, Layers } from "lucide-react";
import { SelectedBuildingData } from "@/types/map";

interface BuildingDossierCardProps {
  building: SelectedBuildingData;
  onClose: () => void;
  onFocusCamera: (lat: number, lon: number, heightM: number) => void;
}

export default function BuildingDossierCard({
  building,
  onClose,
  onFocusCamera
}: BuildingDossierCardProps) {
  const isVerified = (building.heightM || 0) > 0;
  const floorsText = `${building.floors} ${building.floors === 1 ? "Floor" : "Floors"}`;

  return (
    <div className="fixed top-20 right-4 z-40 w-80 sm:w-96 bg-[#121214]/95 backdrop-blur-xl border border-zinc-800 shadow-2xl rounded-2xl p-5 text-zinc-100 animate-in fade-in slide-in-from-top-3 duration-200">
      {/* Header Badge & Close Button */}
      <div className="flex items-center justify-between pb-3">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold uppercase tracking-wider bg-sky-500/15 border border-sky-500/30 text-sky-400">
          <Building2 className="w-3.5 h-3.5" />
          <span>3D BUILDING</span>
        </span>
        <button
          onClick={onClose}
          className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition cursor-pointer"
          title="Close building info"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Building Name & Identifier */}
      <div className="space-y-1 mb-4">
        <h3 className="text-base font-extrabold text-white tracking-tight leading-snug break-words">
          {building.name}
        </h3>
        <p className="text-[10px] text-zinc-500 font-mono tracking-wide truncate">
          ID: {building.id}
        </p>
      </div>

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-2 gap-2 mb-4">
        {/* Height Tile */}
        <div className="bg-[#18181c] border border-zinc-800/80 rounded-xl p-3 space-y-1">
          <div className="flex items-center gap-1 text-[10px] font-semibold text-zinc-400 uppercase tracking-wider">
            <Ruler className="w-3 h-3 text-zinc-500" />
            <span>VERTICAL HEIGHT</span>
          </div>
          <div className="flex items-baseline justify-between gap-1">
            <span className="text-xl font-mono font-bold text-white">
              {Math.round(building.heightM)}m
            </span>
            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              {isVerified ? "VERIFIED" : "ESTIMATED"}
            </span>
          </div>
        </div>

        {/* Storeys Tile */}
        <div className="bg-[#18181c] border border-zinc-800/80 rounded-xl p-3 space-y-1">
          <div className="flex items-center gap-1 text-[10px] font-semibold text-zinc-400 uppercase tracking-wider">
            <Layers className="w-3 h-3 text-zinc-500" />
            <span>EST. STOREYS</span>
          </div>
          <div className="text-xl font-mono font-bold text-white">
            {floorsText}
          </div>
        </div>

        {/* Footprint Area Tile (Full Width) */}
        <div className="col-span-2 bg-[#18181c] border border-zinc-800/80 rounded-xl p-3 space-y-1">
          <div className="flex items-center gap-1 text-[10px] font-semibold text-zinc-400 uppercase tracking-wider">
            <span>📐</span>
            <span>FOOTPRINT AREA</span>
          </div>
          <div className="text-xl font-mono font-bold text-white">
            {building.footprintSqM.toLocaleString()} m²
            <span className="text-xs text-zinc-500 font-sans font-normal ml-2">
              ({building.footprintSqFt.toLocaleString()} sq ft)
            </span>
          </div>
        </div>
      </div>

      {/* Specifications Key-Value List */}
      <div className="border-t border-zinc-800/80 pt-3 pb-4 space-y-2 text-xs">
        <div className="flex items-center justify-between text-zinc-400">
          <span>Classification:</span>
          <span className="font-semibold text-zinc-200">{building.typology}</span>
        </div>
        <div className="flex items-center justify-between text-zinc-400">
          <span>Height Determination:</span>
          <span className="font-semibold text-zinc-200">Verified</span>
        </div>
        <div className="flex items-center justify-between text-zinc-400">
          <span>Dataset Source:</span>
          <span className="font-semibold text-zinc-200 text-right">
            Survey of India / OpenFreeMap 3D Urban Cache
          </span>
        </div>
      </div>

      {/* Action Button */}
      <button
        onClick={() => onFocusCamera(building.lat, building.lon, building.heightM)}
        className="w-full bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-sky-950/40 transition active:scale-[0.98] cursor-pointer text-xs"
      >
        <Target className="w-4 h-4" />
        <span>Focus Camera</span>
      </button>
    </div>
  );
}
