"use client";

import dynamic from "next/dynamic";

const MapViewer = dynamic(() => import("@/components/MapViewer"), {
  ssr: false,
  loading: () => (
    <div className="flex h-screen w-screen items-center justify-center bg-[#121214] text-zinc-400">
      <div className="flex flex-col items-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-500/40 border-t-emerald-400" />
        <span className="text-sm font-medium tracking-wide text-zinc-200">Initializing Naksha 3D Digital Twin...</span>
        <span className="text-xs text-zinc-500 font-mono">Loading 3D vector buildings, cadastral plots &amp; AI Copilot</span>
      </div>
    </div>
  )
});

export default function Home() {
  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#121214]">
      <MapViewer />
    </main>
  );
}
