import { open } from "node:fs/promises";
import path from "node:path";
import { signedIn } from "@/lib/server/auth";
import { TILES } from "@/lib/server/files";
import { timed } from "@/lib/server/http";

export const dynamic = "force-dynamic";
const FILES: Record<string, string> = { "bengaluru.pmtiles": "application/octet-stream", "terrain.pmtiles": "application/octet-stream", "ground.pmtiles": "application/octet-stream", "analysis.pmtiles": "application/octet-stream", "pipes.pmtiles": "application/octet-stream", "traffic.pmtiles": "application/octet-stream", "water_risk.png": "image/png", "water_risk.json": "application/json",
  ...Object.fromEntries([1791, 1843, 1924, 1955].flatMap((y) => [[`history-${y}.json`, "application/json"], [`history-${y}.webp`, "image/webp"]])), "history-growth.json": "application/json", "history-far.bin": "application/octet-stream", "history-near.bin": "application/octet-stream", "history-land.webp": "image/webp", "history-city.webp": "image/webp", "history-since.png": "image/png" };
const MAX = 16 * 1024 * 1024; // far above any one tile or directory; stops one request from pulling the whole city into memory

/** Map files, in byte ranges, for signed-in people only. */
export async function GET(req: Request, a: { params: Promise<{ file: string }> }) { return timed(req, () => read(req, a)); }
async function read(req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params, type = Object.hasOwn(FILES, file) ? FILES[file] : null, no = (status: number, h?: HeadersInit) => new Response(null, { status, headers: { "Cache-Control": "no-store", ...h } });
  if (!(await signedIn())) return no(401); if (!type) return no(404);
  const f = await open(path.join(TILES, file)).catch(() => null); if (!f) return no(404);
  try {
    const { size, mtimeMs } = await f.stat(), etag = `"${size.toString(36)}-${Math.floor(mtimeMs).toString(36)}"`, r = req.headers.get("range"), m = r?.match(/^bytes=(\d+)-(\d*)$/); if (r && !m) return no(416, { "Content-Range": `bytes */${size}` });
    const from = m ? +m[1] : 0, to = Math.min(size - 1, m?.[2] ? +m[2] : size - 1), n = to - from + 1; if (n <= 0 || n > MAX) return no(416, { "Content-Range": `bytes */${size}` });
    const head: Record<string, string> = { "Content-Type": type, ETag: etag, "Accept-Ranges": "bytes", "Cache-Control": "private, no-cache", Vary: "Cookie" }; if (!m && req.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers: head });
    const b = Buffer.allocUnsafe(n); let got = 0; while (got < n) { const { bytesRead } = await f.read(b, got, n - got, from + got); if (!bytesRead) break; got += bytesRead; }
    return new Response(b.subarray(0, got), { status: m ? 206 : 200, headers: { ...head, "Content-Length": String(got), ...(m ? { "Content-Range": `bytes ${from}-${from + got - 1}/${size}` } : {}) } });
  } finally { await f.close(); }
}
