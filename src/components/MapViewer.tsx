"use client";

import dynamic from "next/dynamic";

const CesiumMapViewer = dynamic(() => import("@/components/CesiumMapViewer"), {
  ssr: false,
  loading: () => (
    <div className="flex h-screen w-screen items-center justify-center bg-[#121214] text-zinc-400">
      <div className="flex flex-col items-center gap-3">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-amber-500/40 border-t-amber-400" />
        <span className="text-sm font-medium tracking-wide text-zinc-200">Initializing Cesium 3D Digital Twin...</span>
        <span className="text-xs text-zinc-500 font-mono">Loading 3D Buildings, Bengaluru Terrain &amp; Infrastructure</span>
      </div>
    </div>
  )
});

export default function MapViewer() {
  return <CesiumMapViewer />;
}
