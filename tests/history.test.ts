import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { AGES, ERAS } from "../src/lib/history";

describe("Bengaluru through time", () => {
  it("runs forward, and every period says what is known and what is filled in", () => { const y = ERAS.map((e) => e.year); assert.deepEqual(y, [...y].sort((a, b) => a - b)); for (const e of ERAS) { assert.ok(e.real && e.filled && e.source); assert.match(e.link, /^https:\/\//); } assert.equal(AGES.at(-1)![0], ERAS.at(-1)!.year); });
  it("only serves its files to signed-in people, from a fixed list", () => { const r = readFileSync("src/app/tiles/[file]/route.ts", "utf8"); for (const e of ERAS.filter((x) => x.kind === "map")) assert.ok(r.includes(String(e.year))); assert.ok(r.indexOf("signedIn()") < r.indexOf("open(path.join")); });
  const data = existsSync("data/tiles/history-1791.json"); // not in a fresh checkout
  it("keeps every house inside its circle", { skip: !data }, () => { for (const e of ERAS.filter((x) => x.kind === "map")) { const d = JSON.parse(readFileSync(`data/tiles/history-${e.year}.json`, "utf8")) as { c: [number, number]; r: number; houses: number[]; traced: number }; assert.equal(d.houses.length % 7, 0); assert.ok(d.traced < d.houses.length / 7); let out = 0; for (let i = 0; i < d.houses.length; i += 7) { if (Math.hypot(d.houses[i] / 10 - d.c[0], d.houses[i + 1] / 10 - d.c[1]) > d.r + 5) out++; assert.ok(d.houses[i + 6] >= 0 && d.houses[i + 6] <= 9); } assert.equal(out, 0, `${e.year}: ${out} outside`); } });
  it("puts each square of the modern city on the clock", { skip: !data }, () => { const b = readFileSync("data/tiles/history-growth.bin"), a = new Int16Array(b.buffer, b.byteOffset, b.length / 2); assert.equal(a.length % 5, 0); for (let i = 4; i < a.length; i += 5) assert.ok(a[i] >= 1985 && a[i] <= 2023); });
});
