"use client";

import dynamic from "next/dynamic";
import { Suspense } from "react";

const MapViewer = dynamic(() => import("@/components/MapViewer"), {
  ssr: false,
  loading: () => (
    <div className="flex h-screen w-screen items-center justify-center bg-[#0d0d12] text-zinc-400">
      <div className="flex flex-col items-center gap-3">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-amber-500/40 border-t-amber-400" />
        <span className="text-sm font-semibold tracking-wide text-zinc-200">Initializing Naksha 3D Engine...</span>
        <span className="text-xs text-zinc-500 font-mono">Loading Bengaluru 3D Photogrammetry, Terrain &amp; Infrastructure</span>
      </div>
    </div>
  ),
});

export default function MapPage() {
  return (
    <main className="fixed inset-0 h-screen w-screen overflow-hidden bg-[#0d0d12]">
      <Suspense fallback={null}>
        <MapViewer />
      </Suspense>
    </main>
  );
}
