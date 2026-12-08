// The city map draws in a worker that must be served as its own file. Copy the one that matches the installed MapLibre.
import { copyFileSync } from "node:fs";
copyFileSync(new URL("../node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url), new URL("../public/maplibre-gl-worker.mjs", import.meta.url));
