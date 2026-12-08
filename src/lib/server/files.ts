import "server-only";
import path from "node:path";

/** Built by scripts/pipeline. Kept outside public/, so nothing here is served without a session. */
export const TILES = path.join(process.cwd(), "data", "tiles");
