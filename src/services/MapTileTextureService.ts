import * as THREE from "three";

/**
 * MapTileTextureService
 * Fetches real high-resolution street/satellite map raster tiles and stitches them
 * into an exact 2048x2048 canvas texture for the circular base pedestal disc in Three.js.
 * Zero tokens, zero watermarks, CORS-enabled worldwide tiles.
 */
export class MapTileTextureService {
  private static cache: Map<string, THREE.CanvasTexture> = new Map();

  public static async getMapTexture(
    centerLon: number,
    centerLat: number,
    radiusM: number,
    style: "liberty" | "satellite" | "dark" | "positron" = "liberty"
  ): Promise<THREE.CanvasTexture | null> {
    if (typeof window === "undefined" || typeof document === "undefined") {
      return null;
    }

    const cacheKey = `${centerLon.toFixed(4)}_${centerLat.toFixed(4)}_${Math.round(radiusM)}_${style}`;
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey)!;
    }

    try {
      const z = radiusM > 800 ? 15 : 16;
      const mPerDegLat = 110574.0;
      const mPerDegLon = 111320.0 * Math.cos(centerLat * (Math.PI / 180));

      const minLon = centerLon - radiusM / mPerDegLon;
      const maxLon = centerLon + radiusM / mPerDegLon;
      const minLat = centerLat - radiusM / mPerDegLat;
      const maxLat = centerLat + radiusM / mPerDegLat;

      const lon2tile = (lon: number, zoom: number) => ((lon + 180) / 360) * Math.pow(2, zoom);
      const lat2tile = (lat: number, zoom: number) => {
        const latRad = (lat * Math.PI) / 180;
        return ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * Math.pow(2, zoom);
      };
      const tile2lon = (x: number, zoom: number) => (x / Math.pow(2, zoom)) * 360 - 180;
      const tile2lat = (y: number, zoom: number) => {
        const n = Math.PI - (2 * Math.PI * y) / Math.pow(2, zoom);
        return (Math.atan(Math.sinh(n)) * 180) / Math.PI;
      };

      const minTx = Math.floor(lon2tile(minLon, z));
      const maxTx = Math.floor(lon2tile(maxLon, z));
      const minTy = Math.floor(lat2tile(maxLat, z));
      const maxTy = Math.floor(lat2tile(minLat, z));

      const cols = maxTx - minTx + 1;
      const rows = maxTy - minTy + 1;

      const compCanvas = document.createElement("canvas");
      compCanvas.width = cols * 256;
      compCanvas.height = rows * 256;
      const ctx = compCanvas.getContext("2d");
      if (!ctx) return null;

      const loadPromises: Promise<void>[] = [];
      for (let ty = minTy; ty <= maxTy; ty++) {
        for (let tx = minTx; tx <= maxTx; tx++) {
          const colIdx = tx - minTx;
          const rowIdx = ty - minTy;

          let tileUrl = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${z}/${ty}/${tx}`;
          if (style === "satellite") {
            tileUrl = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${ty}/${tx}`;
          } else if (style === "dark") {
            tileUrl = `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/${z}/${ty}/${tx}`;
          } else if (style === "positron") {
            tileUrl = `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/${z}/${ty}/${tx}`;
          }

          loadPromises.push(
            new Promise((resolve) => {
              const img = new Image();
              img.crossOrigin = "anonymous";
              img.onload = () => {
                ctx.drawImage(img, colIdx * 256, rowIdx * 256, 256, 256);
                resolve();
              };
              img.onerror = () => {
                ctx.fillStyle = "#f1f5f9";
                ctx.fillRect(colIdx * 256, rowIdx * 256, 256, 256);
                resolve();
              };
              img.src = tileUrl;
            })
          );
        }
      }

      await Promise.all(loadPromises);

      // Crop canvas exactly to bounding box
      const tileMinLon = tile2lon(minTx, z);
      const tileMaxLon = tile2lon(maxTx + 1, z);
      const tileMaxLat = tile2lat(minTy, z);
      const tileMinLat = tile2lat(maxTy + 1, z);

      const totalW = cols * 256;
      const totalH = rows * 256;

      const cropLeft = ((minLon - tileMinLon) / (tileMaxLon - tileMinLon)) * totalW;
      const cropRight = ((maxLon - tileMinLon) / (tileMaxLon - tileMinLon)) * totalW;
      const cropTop = ((tileMaxLat - maxLat) / (tileMaxLat - tileMinLat)) * totalH;
      const cropBottom = ((tileMaxLat - minLat) / (tileMaxLat - tileMinLat)) * totalH;

      const finalCanvas = document.createElement("canvas");
      finalCanvas.width = 2048;
      finalCanvas.height = 2048;
      const fCtx = finalCanvas.getContext("2d");
      if (!fCtx) return null;

      fCtx.drawImage(
        compCanvas,
        cropLeft,
        cropTop,
        cropRight - cropLeft,
        cropBottom - cropTop,
        0,
        0,
        2048,
        2048
      );

      const texture = new THREE.CanvasTexture(finalCanvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.wrapS = THREE.ClampToEdgeWrapping;
      texture.wrapT = THREE.ClampToEdgeWrapping;
      texture.needsUpdate = true;

      this.cache.set(cacheKey, texture);
      return texture;
    } catch (e) {
      console.warn("Map tile texture creation note:", e);
      return null;
    }
  }

  public static clearCache() {
    for (const tex of this.cache.values()) {
      try {
        tex.dispose();
      } catch {
        // ignore
      }
    }
    this.cache.clear();
  }
}
