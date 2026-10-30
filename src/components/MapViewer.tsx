"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";

const OpenFreeMapViewer = dynamic(() => import("@/components/OpenFreeMapViewer"), {
  ssr: false,
  loading: () => (
    <div className="flex h-screen w-screen items-center justify-center bg-[#121214] text-zinc-400">
      <div className="flex flex-col items-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-500/40 border-t-emerald-400" />
        <span className="text-sm tracking-wide">Connecting to OpenFreeMap 3D...</span>
      </div>
    </div>
  )
});

const CesiumMapViewerBackup = dynamic(() => import("@/components/CesiumMapViewerBackup"), {
  ssr: false,
  loading: () => (
    <div className="flex h-screen w-screen items-center justify-center bg-[#121214] text-zinc-400">
      <div className="flex flex-col items-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-600 border-t-zinc-200" />
        <span className="text-sm tracking-wide">Initializing Cesium 3D Engine (Backup)...</span>
      </div>
    </div>
  )
});

export default function MapViewer() {
  const [engine, setEngine] = useState<"openfreemap" | "cesium">("openfreemap");

  if (engine === "cesium") {
    return <CesiumMapViewerBackup onSwitchToOpenFreeMap={() => setEngine("openfreemap")} />;
  }

  return <OpenFreeMapViewer onSwitchToCesiumBackup={() => setEngine("cesium")} />;
}
