"use client";

import React, { useEffect, useRef, useState } from "react";

export default function MapViewer() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let viewer: any = null;
    let isMounted = true;

    async function initCesium() {
      if (!containerRef.current) return;

      // Set Cesium base URL for static assets (Workers, Assets, Widgets)
      (window as any).CESIUM_BASE_URL = "/cesium";

      const Cesium = await import("cesium");

      if (!isMounted || !containerRef.current) return;

      const ionToken = process.env.NEXT_PUBLIC_CESIUM_ION_TOKEN || "";
      if (ionToken) {
        Cesium.Ion.defaultAccessToken = ionToken;
      }

      // Default OpenStreetMap imagery provider
      const osmProvider = new Cesium.UrlTemplateImageryProvider({
        url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
        maximumLevel: 19,
        credit: "© OpenStreetMap contributors"
      });

      viewer = new Cesium.Viewer(containerRef.current, {
        animation: false,
        timeline: false,
        fullscreenButton: false,
        homeButton: false,
        navigationHelpButton: false,
        sceneModePicker: false,
        geocoder: false,
        baseLayerPicker: false,
        infoBox: true,
        selectionIndicator: false,
        baseLayer: new Cesium.ImageryLayer(osmProvider)
      });

      // Fly to Bengaluru coordinates: Lat 12.9716, Lon 77.5946
      viewer.camera.flyTo({
        destination: Cesium.Cartesian3.fromDegrees(77.5946, 12.9716, 2800),
        orientation: {
          heading: Cesium.Math.toRadians(0.0),
          pitch: Cesium.Math.toRadians(-35.0),
          roll: 0.0
        },
        duration: 1.5
      });

      setLoading(false);
    }

    initCesium();

    return () => {
      isMounted = false;
      if (viewer && !viewer.isDestroyed()) {
        viewer.destroy();
      }
    };
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden">
      {loading && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#121214]">
          <div className="text-zinc-300">Loading Bengaluru 3D Map...</div>
        </div>
      )}
      <div ref={containerRef} className="w-full h-full" id="cesiumContainer" />
    </div>
  );
}
