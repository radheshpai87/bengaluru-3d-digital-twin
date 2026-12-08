import { readFile } from "node:fs/promises";
import path from "node:path";
import { station } from "@/lib/server/metro";
import { TILES } from "@/lib/server/files";

export const dynamic = "force-dynamic";
/** The small public plan of one station area. Only names in the station list are read from disk. */
export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }) {
  const s = await station((await params).file.replace(/\.jpg$/, "")), b = s && (await readFile(path.join(TILES, "metro", `${s.slug}.jpg`)).catch(() => null));
  return b ? new Response(new Uint8Array(b), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=604800, stale-while-revalidate=2592000" } }) : new Response(null, { status: 404 });
}
