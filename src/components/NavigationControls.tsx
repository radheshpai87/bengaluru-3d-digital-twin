"use client";

import React from "react";
import { Plus, Minus, Compass, Box, Home } from "lucide-react";

interface NavigationControlsProps {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetNorth: () => void;
  onToggleTilt: () => void;
  onFlyToHome: () => void;
  heading: number;
  pitch: number;
}

export default function NavigationControls({
  onZoomIn,
  onZoomOut,
  onResetNorth,
  onToggleTilt,
  onFlyToHome,
  heading,
  pitch
}: NavigationControlsProps) {
  const is3D = pitch < -45;

  return (
    <div className="flex flex-col gap-1.5 p-1 bg-[#1e1e22]/90 backdrop-blur border border-[#333338] rounded-md shadow-lg">
      <button
        onClick={onResetNorth}
        title="Reset North orientation"
        className="w-8 h-8 flex items-center justify-center rounded text-zinc-300 hover:text-white hover:bg-zinc-800 transition"
      >
        <Compass
          className="w-4 h-4 transition-transform duration-200"
          style={{ transform: `rotate(${-heading}deg)` }}
        />
      </button>

      <button
        onClick={onToggleTilt}
        title={is3D ? "Switch to Top-down 2D" : "Switch to Angled 3D"}
        className="w-8 h-8 flex items-center justify-center rounded text-zinc-300 hover:text-white hover:bg-zinc-800 transition"
      >
        <Box className="w-4 h-4" />
      </button>

      <button
        onClick={onFlyToHome}
        title="Fly to Central Bengaluru"
        className="w-8 h-8 flex items-center justify-center rounded text-zinc-300 hover:text-white hover:bg-zinc-800 transition"
      >
        <Home className="w-4 h-4" />
      </button>

      <div className="h-[1px] bg-zinc-700/60 my-0.5" />

      <button
        onClick={onZoomIn}
        title="Zoom In"
        className="w-8 h-8 flex items-center justify-center rounded text-zinc-300 hover:text-white hover:bg-zinc-800 transition"
      >
        <Plus className="w-4 h-4" />
      </button>

      <button
        onClick={onZoomOut}
        title="Zoom Out"
        className="w-8 h-8 flex items-center justify-center rounded text-zinc-300 hover:text-white hover:bg-zinc-800 transition"
      >
        <Minus className="w-4 h-4" />
      </button>
    </div>
  );
}
