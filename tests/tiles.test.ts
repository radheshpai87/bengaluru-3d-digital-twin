import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PMTiles } from "pmtiles";
import { Archive } from "../src/lib/geo/range";
import { thin } from "../src/lib/three/CityTrees";

/** Stands in for the map file: counts reads, and can fail or wait. */
function fake(answer: (n: number, signal?: AbortSignal) => Promise<ArrayBuffer>) {
  let n = 0; const real = PMTiles.prototype.getZxy; PMTiles.prototype.getZxy = async (_z, _x, _y, signal) => ({ data: await answer(++n, signal) });
  return { a: new Archive({ getKey: () => "x", getBytes: async () => ({ data: new ArrayBuffer(0) }) }, 2), reads: () => n, restore: () => { PMTiles.prototype.getZxy = real; } };
}
const bytes = () => new Uint8Array([1, 2, 3]).buffer as ArrayBuffer;

describe("map tiles", () => {
  it("are fetched once for everyone, and each user gets a copy of their own", async () => {
    const f = fake(async () => bytes()); try { const [p, q] = await Promise.all([f.a.getZxy(15, 1, 1), f.a.getZxy(15, 1, 1)]); assert.equal(f.reads(), 1); assert.notEqual(p!.data, q!.data); structuredClone(p!.data, { transfer: [p!.data] }); assert.equal((await f.a.getZxy(15, 1, 1))!.data.byteLength, 3); assert.equal(f.reads(), 1); } finally { f.restore(); }
  });
  it("keep coming for the others when one user leaves, and stop when the last one does", async () => {
    let stopped = false, let_go = () => {}; const f = fake((_, s) => new Promise((ok, no) => { let_go = () => ok(bytes()); s?.addEventListener("abort", () => { stopped = true; no(s.reason); }); }));
    try { const a = new AbortController(), b = new AbortController(), p = f.a.getZxy(15, 1, 1, a.signal), q = f.a.getZxy(15, 1, 1, b.signal); a.abort(); await assert.rejects(p); assert.equal(stopped, false); let_go(); assert.equal((await q)!.data.byteLength, 3); const c = new AbortController(), r = f.a.getZxy(15, 2, 2, c.signal); c.abort(); await assert.rejects(r); assert.equal(stopped, true); } finally { f.restore(); }
  });
  it("are asked for again after a failure, with a fresh index", async () => {
    const f = fake(async (n) => { if (n === 1) throw new Error("offline"); return bytes(); }); try { const old = f.a.cache; await assert.rejects(f.a.getZxy(15, 1, 1)); assert.notEqual(f.a.cache, old); assert.equal((await f.a.getZxy(15, 1, 1))!.data.byteLength, 3); } finally { f.restore(); }
  });
  it("only keep the last few", async () => { const f = fake(async () => bytes()); try { for (const x of [1, 2, 3, 4]) await f.a.getZxy(15, x, 1); await f.a.getZxy(15, 4, 1); assert.equal(f.reads(), 4); await f.a.getZxy(15, 1, 1); assert.equal(f.reads(), 5); } finally { f.restore(); } });
});
describe("trees on the city map", () => {
  it("drops a crown that lies inside a taller one and keeps the rest", () => { const t = thin([{ x: 100, y: 100, h: 8, r: 0 }, { x: 102, y: 100, h: 16, r: 0 }, { x: 120, y: 100, h: 6, r: 0 }]); assert.deepEqual(t.map((x) => x.h).sort((a, b) => a - b), [6, 16]); });
});
