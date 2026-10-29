"use client";

import React from "react";

interface StatusBarProps {
  lat: number;
  lon: number;
  height: number;
  heading: number;
  pitch: number;
  terrainActive: boolean;
}

export default function StatusBar({
  lat,
  lon,
  height,
  heading,
  pitch,
  terrainActive
}: StatusBarProps) {
  const formatCoord = (val: number, posChar: string, negChar: string) => {
    const dir = val >= 0 ? posChar : negChar;
    return `${Math.abs(val).toFixed(4)}° ${dir}`;
  };

  const formatHeight = (h: number) => {
    if (h >= 1000) {
      return `${(h / 1000).toFixed(2)} km`;
    }
    return `${Math.round(h)} m`;
  };

  return (
    <div className="flex items-center gap-3 px-3 py-1 bg-[#18181b]/80 backdrop-blur border border-[#333338] rounded-md text-[11px] font-mono text-zinc-400 select-none shadow">
      <span>
        {formatCoord(lat, "N", "S")}, {formatCoord(lon, "E", "W")}
      </span>
      <span className="text-zinc-600">|</span>
      <span>Alt: {formatHeight(height)}</span>
      <span className="text-zinc-600">|</span>
      <span>Hdg: {Math.round(heading)}°</span>
      <span className="text-zinc-600">|</span>
      <span>Pitch: {Math.round(pitch)}°</span>
      <span className="text-zinc-600">|</span>
      <span className={terrainActive ? "text-emerald-400" : "text-zinc-500"}>
        {terrainActive ? "3D Terrain" : "Ellipsoid"}
      </span>
    </div>
  );
}
