import { PMTiles, type RangeResponse, type Source } from "pmtiles";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Reads byte ranges of one large file. Two reasons not to use the library's own reader:
 * Chrome's HTTP cache can fail or mix up many parallel ranges of the same URL, so it is bypassed;
 * and one dropped request should not leave a hole in the city, so reads are retried.
 */
class RangeSource implements Source {
  private etag: string | undefined;
  constructor(private url: string) {}
  getKey() { return this.url; }
  async getBytes(offset: number, length: number, signal?: AbortSignal): Promise<RangeResponse> {
    for (let i = 0; ; i++) {
      try {
        const r = await fetch(this.url, { signal, cache: "no-store", headers: { range: `bytes=${offset}-${offset + length - 1}` } });
        if (r.status === 401) throw new Missing("Your session has ended. Reload the page to sign in again.");
        if (r.status === 404) throw new Missing("The city data has not been built on this server yet.");
        if (r.status !== 206) throw new Error(`Map data request returned ${r.status}`);
        const etag = r.headers.get("etag") ?? undefined, data = await r.arrayBuffer();
        if (this.etag && etag && etag !== this.etag) throw new Missing("The map data was just updated. Reload the page.");
        this.etag ??= etag; return { data, etag };
      } catch (e) { if (signal?.aborted || e instanceof Missing || i >= 3) throw e instanceof TypeError ? new Error("The map data did not load. Check your connection and try again.") : e; await wait(150 * 2 ** i); }
    }
  }
}
class Missing extends Error {}

const open = new Map<string, PMTiles>();
/** One archive object per file, shared by the map and the 3D scene, so directories are read once. */
export function archive(path: string) { const url = new URL(path, location.origin).href; let a = open.get(url); if (!a) open.set(url, (a = new PMTiles(new RangeSource(url)))); return a; }
