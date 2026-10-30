"use client";

import React, { useState, useEffect } from "react";
import {
  GripVertical,
  Eye,
  EyeOff,
  X,
  Layers,
  Sparkles,
  ExternalLink,
  RotateCcw,
  Search,
  Globe2,
  Info,
  Loader2
} from "lucide-react";
import { PlateItem } from "@/types/plates";
import { DEFAULT_27_PLATES } from "@/utils/planetary-computer";

interface PlatesManagerPanelProps {
  isOpen: boolean;
  onClose: () => void;
  isExploded: boolean;
  onToggleExplode: (exploded: boolean) => void;
  plates?: PlateItem[];
  onPlatesChange?: (plates: PlateItem[]) => void;
  onSelectPlate?: (plate: PlateItem) => void;
  activePlateId?: string | null;
  siteCoordinates?: { lat: number; lon: number };
}

export default function PlatesManagerPanel({
  isOpen,
  onClose,
  isExploded,
  onToggleExplode,
  plates: externalPlates,
  onPlatesChange,
  onSelectPlate,
  activePlateId,
  siteCoordinates = { lat: 12.9791, lon: 77.5856 }
}: PlatesManagerPanelProps) {
  const [plates, setPlates] = useState<PlateItem[]>(externalPlates || DEFAULT_27_PLATES);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<"all" | "planetary" | "urban" | "microclimate" | "mobility">("all");
  const [expandedPlateId, setExpandedPlateId] = useState<string | null>(null);
  const [pcMetadata, setPcMetadata] = useState<Record<string, any>>({});
  const [loadingPc, setLoadingPc] = useState(false);

  // Sync external plates if provided
  useEffect(() => {
    if (externalPlates) {
      setPlates(externalPlates);
    }
  }, [externalPlates]);

  // Fetch live Planetary Computer data for current coordinates
  useEffect(() => {
    if (!isOpen) return;
    let isMounted = true;
    setLoadingPc(true);

    fetch(`/api/planetary-computer?lat=${siteCoordinates.lat}&lon=${siteCoordinates.lon}`)
      .then((res) => res.json())
      .then((data) => {
        if (isMounted && data.success && data.planetaryComputer?.items) {
          setPcMetadata(data.planetaryComputer.items);
        }
      })
      .catch((err) => console.warn("Failed to load Planetary Computer STAC:", err))
      .finally(() => {
        if (isMounted) setLoadingPc(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, siteCoordinates.lat, siteCoordinates.lon]);

  if (!isOpen) return null;

  const handleToggleVisibility = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = plates.map((p) => (p.id === id ? { ...p, visible: !p.visible } : p));
    setPlates(updated);
    if (onPlatesChange) onPlatesChange(updated);
  };

  const handleRemovePlate = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = plates.filter((p) => p.id !== id);
    setPlates(updated);
    if (onPlatesChange) onPlatesChange(updated);
  };

  const handleResetPlates = () => {
    setPlates(DEFAULT_27_PLATES);
    if (onPlatesChange) onPlatesChange(DEFAULT_27_PLATES);
  };

  const filteredPlates = plates.filter((p) => {
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.pcTitle && p.pcTitle.toLowerCase().includes(searchQuery.toLowerCase()));

    if (!matchesSearch) return false;
    if (activeFilter === "all") return true;
    if (activeFilter === "planetary") return p.sourceType === "Planetary Computer";
    if (activeFilter === "urban") return p.category === "urban";
    if (activeFilter === "microclimate") return p.category === "microclimate";
    if (activeFilter === "mobility") return p.category === "mobility";
    return true;
  });

  return (
    <div className="fixed top-14 right-4 z-50 w-[360px] max-h-[calc(100vh-4.5rem)] flex flex-col bg-[#121214]/95 backdrop-blur-2xl border border-zinc-800 rounded-2xl shadow-2xl shadow-black/80 text-zinc-200 overflow-hidden animate-in fade-in slide-in-from-right-4 duration-200 font-sans">
      {/* Header matching user image reference */}
      <div className="p-3.5 border-b border-zinc-800/80 flex items-center justify-between bg-zinc-950/60">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
            <Layers className="w-3.5 h-3.5" />
          </div>
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-2">
              PLATES
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-zinc-800 text-amber-400 font-semibold border border-zinc-700">
                {plates.length}
              </span>
            </h2>
            <p className="text-[10px] text-zinc-400 flex items-center gap-1.5">
              <span>Microsoft Planetary Computer &amp; 3D Strata</span>
              {loadingPc && <Loader2 className="w-2.5 h-2.5 animate-spin text-amber-400" />}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={handleResetPlates}
            title="Reset to 27 Default Plates"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onClose}
            title="Close Plates Panel"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Exploded Strata Hero Bar */}
      <div className="px-3.5 py-2.5 bg-gradient-to-r from-amber-500/10 via-emerald-500/10 to-transparent border-b border-zinc-800/80 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="w-3.5 h-3.5 text-amber-400" />
          <span className="text-[11px] font-medium text-zinc-300">
            {isExploded ? "3D Axonometric Strata Active" : "Separate into Suspended Discs"}
          </span>
        </div>
        <button
          onClick={() => onToggleExplode(!isExploded)}
          className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition flex items-center gap-1.5 cursor-pointer ${
            isExploded
              ? "bg-amber-500 text-zinc-950 shadow-md shadow-amber-500/20"
              : "bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700"
          }`}
        >
          {isExploded ? "Exploded ON" : "Explode 3D"}
        </button>
      </div>

      {/* Filter Tabs & Search */}
      <div className="p-2.5 border-b border-zinc-800/80 space-y-2 bg-[#161619]">
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-zinc-500" />
          <input
            type="text"
            placeholder="Search plates or planetary datasets..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-[#1e1e23] border border-zinc-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-500/50"
          />
        </div>

        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar text-[10px]">
          <button
            onClick={() => setActiveFilter("all")}
            className={`px-2 py-1 rounded-md transition whitespace-nowrap cursor-pointer ${
              activeFilter === "all"
                ? "bg-zinc-200 text-zinc-950 font-bold"
                : "text-zinc-400 hover:text-white bg-zinc-800/60"
            }`}
          >
            All ({plates.length})
          </button>
          <button
            onClick={() => setActiveFilter("planetary")}
            className={`px-2 py-1 rounded-md transition whitespace-nowrap flex items-center gap-1 cursor-pointer ${
              activeFilter === "planetary"
                ? "bg-amber-500 text-zinc-950 font-bold"
                : "text-amber-400 hover:text-amber-300 bg-amber-500/10 border border-amber-500/20"
            }`}
          >
            <Globe2 className="w-2.5 h-2.5" />
            Planetary Computer (8)
          </button>
          <button
            onClick={() => setActiveFilter("urban")}
            className={`px-2 py-1 rounded-md transition whitespace-nowrap cursor-pointer ${
              activeFilter === "urban"
                ? "bg-sky-500 text-zinc-950 font-bold"
                : "text-zinc-400 hover:text-white bg-zinc-800/60"
            }`}
          >
            Urban 3D
          </button>
          <button
            onClick={() => setActiveFilter("microclimate")}
            className={`px-2 py-1 rounded-md transition whitespace-nowrap cursor-pointer ${
              activeFilter === "microclimate"
                ? "bg-emerald-500 text-zinc-950 font-bold"
                : "text-zinc-400 hover:text-white bg-zinc-800/60"
            }`}
          >
            Climate
          </button>
          <button
            onClick={() => setActiveFilter("mobility")}
            className={`px-2 py-1 rounded-md transition whitespace-nowrap cursor-pointer ${
              activeFilter === "mobility"
                ? "bg-purple-500 text-zinc-950 font-bold"
                : "text-zinc-400 hover:text-white bg-zinc-800/60"
            }`}
          >
            Mobility
          </button>
        </div>
      </div>

      {/* Plates List matching user screenshot */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5 max-h-[500px]">
        {filteredPlates.map((plate) => {
          const isExpanded = expandedPlateId === plate.id;
          const isSelected = activePlateId === plate.id;

          return (
            <div
              key={plate.id}
              className={`rounded-xl border transition overflow-hidden ${
                isSelected
                  ? "bg-amber-500/10 border-amber-500/60 shadow-lg shadow-amber-500/10"
                  : plate.visible
                  ? "bg-[#1c1c20] hover:bg-[#232328] border-zinc-800"
                  : "bg-zinc-900/40 border-zinc-900 opacity-60"
              }`}
            >
              {/* Main Plate Row matching user image */}
              <div
                onClick={() => {
                  if (onSelectPlate) onSelectPlate(plate);
                  setExpandedPlateId(isExpanded ? null : plate.id);
                }}
                className="flex items-center justify-between px-3 py-2 cursor-pointer group"
              >
                {/* Left: Index + Drag Handle + Label */}
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-5 text-[11px] font-mono text-zinc-500 text-center select-none font-semibold">
                    {plate.index}
                  </span>

                  <div className="text-zinc-600 group-hover:text-zinc-400 transition cursor-grab">
                    <GripVertical className="w-3.5 h-3.5" />
                  </div>

                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2 h-2 rounded-full flex-shrink-0"
                      style={{ backgroundColor: plate.color }}
                    />
                    <span className="text-xs font-medium text-zinc-200 capitalize truncate group-hover:text-white">
                      {plate.name}
                    </span>

                    {plate.pcCollection && (
                      <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 font-mono font-medium flex-shrink-0">
                        PC
                      </span>
                    )}
                  </div>
                </div>

                {/* Right: Value Pill + Eye Toggle + Delete Button */}
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {plate.value && (
                    <span className="text-[10px] font-mono text-zinc-400 bg-zinc-900 px-2 py-0.5 rounded border border-zinc-800">
                      {plate.value}
                    </span>
                  )}

                  <button
                    onClick={(e) => handleToggleVisibility(plate.id, e)}
                    className={`p-1 rounded hover:bg-zinc-700 transition ${
                      plate.visible ? "text-zinc-400 hover:text-white" : "text-zinc-600"
                    }`}
                    title={plate.visible ? "Hide plate" : "Show plate"}
                  >
                    {plate.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>

                  <button
                    onClick={(e) => handleRemovePlate(plate.id, e)}
                    className="p-1 rounded text-zinc-500 hover:text-red-400 hover:bg-zinc-700 transition"
                    title="Remove plate from stack"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Expandable Details Drawer */}
              {isExpanded && (
                <div className="px-3 pb-3 pt-1 border-t border-zinc-800/80 bg-zinc-950/40 text-[11px] space-y-2">
                  <p className="text-zinc-400 leading-relaxed">{plate.description}</p>

                  <div className="grid grid-cols-2 gap-2 pt-1 font-mono text-[10px]">
                    <div className="p-2 rounded bg-zinc-900 border border-zinc-800">
                      <span className="text-zinc-500 block">SOURCE</span>
                      <span className="text-white font-semibold">{plate.sourceType}</span>
                    </div>
                    <div className="p-2 rounded bg-zinc-900 border border-zinc-800">
                      <span className="text-zinc-500 block">AXONOMETRIC DATUM</span>
                      <span className="text-amber-400 font-semibold">+{plate.elevationM}m</span>
                    </div>
                  </div>

                  {plate.pcCollection && (
                    <div className="p-2 rounded bg-amber-950/20 border border-amber-500/30 space-y-1.5">
                      <div className="flex items-center justify-between text-amber-300 font-semibold text-[10px]">
                        <span>Microsoft Planetary Computer</span>
                        <a
                          href={`https://planetarycomputer.microsoft.com/dataset/${plate.pcCollection}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-0.5 text-amber-400 hover:underline"
                        >
                          Catalog <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      </div>
                      <div className="text-[10px] text-zinc-300 font-mono">
                        Collection: <span className="text-amber-200">{plate.pcCollection}</span>
                      </div>
                      {pcMetadata[plate.pcCollection]?.id && (
                        <div className="text-[9px] text-zinc-400 font-mono truncate">
                          STAC Item: {pcMetadata[plate.pcCollection].id}
                        </div>
                      )}
                      {plate.previewUrl && (
                        <div className="pt-1">
                          <span className="text-[9px] text-zinc-400 block mb-1">Live Planetary STAC Tile:</span>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={plate.previewUrl}
                            alt={plate.name}
                            className="w-full h-20 object-cover rounded border border-zinc-800 bg-zinc-900"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer Info & Catalog Link */}
      <div className="p-3 border-t border-zinc-800/80 bg-zinc-950/80 flex items-center justify-between text-[11px]">
        <div className="flex items-center gap-1.5 text-zinc-400">
          <Info className="w-3.5 h-3.5 text-amber-400" />
          <span>27 Plates Stacked Geometrically</span>
        </div>
        <a
          href="https://planetarycomputer.microsoft.com/catalog"
          target="_blank"
          rel="noopener noreferrer"
          className="text-amber-400 hover:text-amber-300 font-medium flex items-center gap-1"
        >
          <span>Catalog</span>
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>
    </div>
  );
}
