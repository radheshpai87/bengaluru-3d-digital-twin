import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const cesiumSrc = path.join(rootDir, 'node_modules', 'cesium', 'Build', 'Cesium');
const cesiumDest = path.join(rootDir, 'public', 'cesium');

if (fs.existsSync(cesiumSrc)) {
  fs.mkdirSync(cesiumDest, { recursive: true });
  fs.cpSync(cesiumSrc, cesiumDest, { recursive: true });
  console.log('Successfully copied Cesium static assets to public/cesium');
}

const maplibreWorkerSrc = path.join(rootDir, 'node_modules', 'maplibre-gl', 'dist', 'maplibre-gl-worker.mjs');
const maplibreWorkerDest = path.join(rootDir, 'public', 'maplibre-gl-worker.mjs');

if (fs.existsSync(maplibreWorkerSrc)) {
  fs.copyFileSync(maplibreWorkerSrc, maplibreWorkerDest);
  console.log('Successfully copied maplibre-gl-worker.mjs to public/');
}
