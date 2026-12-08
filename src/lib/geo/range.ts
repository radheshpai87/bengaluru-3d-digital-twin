import { PMTiles, SharedPromiseCache, type RangeResponse, type Source } from "pmtiles";
import { boot } from "../boot";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const STORE = "naksha-tiles", MOST = 900;
const store = async () => { try { return typeof caches === "undefined" ? null : await caches.open(STORE); } catch { return null; } }; // not there in private windows or over plain http
/** Map pieces kept in this browser are for the person who was signed in, so they go when that person does. */
export const forgetTiles = async () => { try { await caches.delete(STORE); } catch { /* nothing was kept */ } };
/** A whole file that rarely changes: the kept copy is used at once, and a newer one, if there is any, is fetched behind it for the next time. */
export async function keptFile(url: string, signal?: AbortSignal): Promise<Response> { const c = await store(), old = await c?.match(url).catch(() => undefined), get = async () => { const r = await fetch(url, { signal }); if (r.status === 401) void forgetTiles(); else if (r.ok && c) await c.put(url, r.clone()).catch(() => {}); return r; }; if (!old) return get(); setTimeout(() => void get().catch(() => {}), 4000); return old; }
/** Pieces of an older map, and the oldest ones once there are many. */
async function tidy(url: string, etag: string) {
  const c = await store(); if (!c) return; const now = `v=${encodeURIComponent(etag)}&`, keys = await c.keys(), old = keys.filter((k) => k.url.startsWith(`${url}?`) && !k.url.includes(now)), rest = keys.filter((k) => !old.includes(k));
  await Promise.all([...old, ...rest.slice(0, Math.max(0, rest.length - MOST))].map((k) => c.delete(k)));
}

/**
 * Reads byte ranges of one large file. Two reasons not to use the library's own reader:
 * Chrome's HTTP cache can fail or mix up many parallel ranges of the same URL, so it is bypassed;
 * and one dropped request should not leave a hole in the city, so reads are retried.
 * The start of the file always comes from the server, which checks the session and tells the version.
 * Later pieces of that same version are kept in the browser, so a place seen before opens at once.
 */
class RangeSource implements Source {
  private etag: string | undefined;
  constructor(private url: string) {}
  getKey() { return this.url; }
  async getBytes(offset: number, length: number, signal?: AbortSignal): Promise<RangeResponse> {
    const key = offset && this.etag ? `${this.url}?v=${encodeURIComponent(this.etag)}&b=${offset}-${length}` : null, kept = key ? await store() : null;
    if (kept && key) { const r = await kept.match(key).catch(() => undefined); if (r) { const data = await r.arrayBuffer(); if (data.byteLength === length) return { data, etag: this.etag }; } }
    for (let i = 0; ; i++) {
      try {
        const r = await fetch(this.url, { signal, cache: "no-store", headers: { range: `bytes=${offset}-${offset + length - 1}` } });
        if (r.status === 401) { void forgetTiles(); throw new Missing("Your session has ended. Reload the page to sign in again."); }
        if (r.status === 404) throw new Missing("The city data has not been built on this server yet.");
        if (r.status !== 206) throw new Error(`Map data request returned ${r.status}`);
        const etag = r.headers.get("etag") ?? undefined, data = await r.arrayBuffer();
        if (this.etag && etag && etag !== this.etag) throw new Missing("The map data was just updated. Reload the page.");
        if (!this.etag && etag) { this.etag = etag; void tidy(this.url, etag).catch(() => {}); }
        if (kept && key && data.byteLength === length) void kept.put(key, new Response(data.slice(0))).catch(() => {}); // a full disk only means it is fetched again
        return { data, etag };
      } catch (e) { if (signal?.aborted || e instanceof Missing || i >= 3) throw e instanceof TypeError ? new Error("The map data did not load. Check your connection and try again.") : e; await wait(150 * 2 ** i); }
    }
  }
}
class Missing extends Error {}

type Tile = RangeResponse | undefined;
interface Held { data: Promise<Tile>; users: number; done: boolean; stop: AbortController }
/** The map, its trees and the 3D site often need the same tile. It is fetched once and each gets a copy. */
export class Archive extends PMTiles {
  private held = new Map<string, Held>();
  constructor(source: Source, private most = 64) { super(source); }
  override getZxy(z: number, x: number, y: number, signal?: AbortSignal): Promise<Tile> {
    if (signal?.aborted) return Promise.reject(signal.reason); const k = `${z}/${x}/${y}`, old = this.held.get(k), t = old ?? this.fetch(k, z, x, y); this.held.delete(k); this.held.set(k, t); // last used, last to go
    for (const [q, v] of this.held) { if (this.held.size <= this.most) break; if (v.done) this.held.delete(q); }
    t.users++;
    return new Promise((ok, no) => {
      // One user leaving does not stop the others. The last one to leave does.
      const leave = () => { if (--t.users <= 0 && !t.done) { if (this.held.get(k) === t) this.held.delete(k); t.stop.abort(); } no(signal!.reason); }; signal?.addEventListener("abort", leave, { once: true });
      t.data.then((r) => { signal?.removeEventListener("abort", leave); ok(r && { ...r, data: r.data.slice(0) }); }, (e) => { signal?.removeEventListener("abort", leave); no(e); });
    });
  }
  private fetch(k: string, z: number, x: number, y: number): Held {
    const stop = new AbortController(), t: Held = { data: super.getZxy(z, x, y, stop.signal), users: 0, done: false, stop }; boot.asked();
    t.data.then(() => { t.done = true; }, () => { t.done = true; if (this.held.get(k) === t) this.held.delete(k); if (!stop.signal.aborted) this.cache = new SharedPromiseCache(); /* the library remembers a failed index for ever */ }).finally(() => boot.got());
    return t;
  }
}

/** Reads pieces of one large file, and keeps them in this browser. */
export const ranges = (path: string): Source => new RangeSource(new URL(path, location.origin).href);
const open = new Map<string, Archive>();
/** One archive object per file, shared by the map and the 3D scene, so directories are read once. */
export function archive(path: string) { const url = new URL(path, location.origin).href; let a = open.get(url); if (!a) open.set(url, (a = new Archive(new RangeSource(url)))); return a; }
