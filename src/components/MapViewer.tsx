"use client";

import React, { useState, useCallback } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";

const OpenFreeMapViewer = dynamic(() => import("@/components/OpenFreeMapViewer"), {
  ssr: false,
  loading: () => (
    <div className="flex h-screen w-screen items-center justify-center bg-[#121214] text-zinc-400">
      <div className="flex flex-col items-center gap-3">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-amber-500/40 border-t-amber-400" />
        <span className="text-sm font-medium tracking-wide text-zinc-200">Initializing OpenFreeMap 3D Vector Engine...</span>
        <span className="text-xs text-zinc-500 font-mono">Loading 3D Buildings &amp; Infrastructure (tiles.openfreemap.org)</span>
      </div>
    </div>
  )
});

const CesiumMapViewer = dynamic(() => import("@/components/CesiumMapViewer"), {
  ssr: false,
  loading: () => (
    <div className="flex h-screen w-screen items-center justify-center bg-[#121214] text-zinc-400">
      <div className="flex flex-col items-center gap-3">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-amber-500/40 border-t-amber-400" />
        <span className="text-sm font-medium tracking-wide text-zinc-200">Initializing Cesium Satellite 3D Globe...</span>
        <span className="text-xs text-zinc-500 font-mono">Loading Photogrammetry &amp; Terrain (Esri World Imagery)</span>
      </div>
    </div>
  )
});

export default function MapViewer() {
  const searchParams = useSearchParams();
  const paramLat = Number(searchParams.get("lat"));
  const paramLon = Number(searchParams.get("lon"));
  const paramRadius = Number(searchParams.get("radius"));

  const [engine, setEngine] = useState<"openfreemap" | "cesium">("openfreemap");
  const [coords, setCoords] = useState<{ lat: number; lon: number }>({
    lat: Number.isFinite(paramLat) && searchParams.has("lat") ? paramLat : 12.8450, // Electronic City Phase 1 / Bengaluru
    lon: Number.isFinite(paramLon) && searchParams.has("lon") ? paramLon : 77.6675
  });
  const [radiusM, setRadiusM] = useState<number>(
    Number.isFinite(paramRadius) && paramRadius >= 200 && paramRadius <= 3000 ? paramRadius : 1000
  );

  const handleSwitchToCesium = useCallback((newCoords: { lat: number; lon: number }, newRadiusM: number) => {
    setCoords(newCoords);
    setRadiusM(newRadiusM);
    setEngine("cesium");
  }, []);

  const handleSwitchToOpenFreeMap = useCallback((newCoords: { lat: number; lon: number }, newRadiusM: number) => {
    setCoords(newCoords);
    setRadiusM(newRadiusM);
    setEngine("openfreemap");
  }, []);

  if (engine === "cesium") {
    return (
      <CesiumMapViewer
        initialLat={coords.lat}
        initialLon={coords.lon}
        initialRadiusM={radiusM}
        onSwitchToOpenFreeMap={handleSwitchToOpenFreeMap}
      />
    );
  }

  return (
    <OpenFreeMapViewer
      initialLat={coords.lat}
      initialLon={coords.lon}
      initialRadiusM={radiusM}
      onSwitchToCesium={handleSwitchToCesium}
    />
  );
}
