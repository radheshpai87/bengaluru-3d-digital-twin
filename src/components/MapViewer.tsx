"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";

const OpenFreeMapViewer = dynamic(() => import("@/components/OpenFreeMapViewer"), {
  ssr: false,
  loading: () => (
    <div className="flex h-screen w-screen items-center justify-center bg-[#121214] text-zinc-400">
      <div className="flex flex-col items-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-500/40 border-t-emerald-400" />
        <span className="text-sm font-medium tracking-wide text-zinc-200">Connecting to Naksha 3D Map...</span>
        <span className="text-xs text-zinc-500 font-mono">Loading 3D vector buildings &amp; AI Copilot</span>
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
        <span className="text-sm font-medium tracking-wide text-zinc-200">Initializing Cesium 3D Globe...</span>
        <span className="text-xs text-zinc-500 font-mono">Loading Bengaluru photogrammetry &amp; terrain</span>
      </div>
    </div>
  )
});

export default function MapViewer() {
  const [engine, setEngine] = useState<"openfreemap" | "cesium">("openfreemap");

  if (engine === "cesium") {
    return <CesiumMapViewer />;
  }

  return <OpenFreeMapViewer onSwitchToCesiumBackup={() => setEngine("cesium")} />;
}
