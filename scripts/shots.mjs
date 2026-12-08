// Recreates every picture on the landing page and in the README from the running app.
// Usage: LOGIN=you@example.com:password BASE=http://localhost:3000 CHROME=/usr/bin/chromium node scripts/shots.mjs [names...]
// LOGIN is an existing account with a password: the map needs a signed-in person.
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import sharp from "sharp";

const BASE = process.env.BASE ?? "http://localhost:3000", OUT = "public/shots", only = process.argv.slice(2), want = (n) => !only.length || only.some((o) => n.startsWith(o));
mkdirSync(`${OUT}/layers`, { recursive: true });
const LAYERS = ["land", "green", "water", "roads", "transit", "buildings", "trees"], CLEAN = "main > :not(:has(canvas)) , .maplibregl-control-container { display: none !important }";
const b = await chromium.launch({ executablePath: process.env.CHROME ?? "/usr/bin/chromium", args: ["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"] });
const [email, ...pw] = (process.env.LOGIN ?? "").split(":"), door = await b.newContext(), hello = await door.request.post(`${BASE}/api/auth/login`, { headers: { Origin: BASE }, data: { email, password: pw.join(":") } });
if (!hello.ok()) { console.error("Could not sign in. Set LOGIN=email:password."); await b.close(); process.exit(1); }
const storageState = await door.storageState();
const save = (buf, name, width = 2000, q = 80) => sharp(buf).resize({ width, withoutEnlargement: true }).webp({ quality: q, alphaQuality: 90 }).toFile(`${OUT}/${name}.webp`).then((i) => console.log(name, `${i.width}x${i.height}`, `${(i.size / 1024).toFixed(0)} KB`));
async function page(theme, url, { w = 1600, h = 1000, dpr = 1.5 } = {}) { const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, colorScheme: theme, storageState }), p = await c.newPage(); await p.goto(BASE + url, { timeout: 90000 }); return p; }
const scene = async (p) => { await p.waitForFunction(() => window.__scene, null, { timeout: 60000 }); await p.waitForTimeout(3500); };
const time = (p, day, m) => p.evaluate(([d, x]) => window.__scene.setTime(d, x), [day, m]);

for (const t of ["light", "dark"]) {
  if (want("layers")) {
    const p = await page(t, "/studio?lon=77.6228&lat=12.9772&r=480&name=Halasuru"); await scene(p); await p.addStyleTag({ content: CLEAN });
    const shots = await p.evaluate(async (L) => {
      const s = window.__scene, R = s.renderer; s.setInsets(0, 0.01); s.setTime("2026-12-08", 600); await new Promise((r) => setTimeout(r, 600)); const pos = s.fit(s.home, 0)[0].multiplyScalar(1.0); s.camera.position.copy(pos); s.camera.lookAt(0, -60, 0); s.controls.enabled = false;
      s.touch(); await new Promise((r) => setTimeout(r, 400)); const bg = s.scene.background; s.scene.background = null; R.setClearColor(0x000000, 0); const out = {}, snap = () => { R.render(s.scene, s.camera); return R.domElement.toDataURL("image/png"); }; out.all = snap();
      for (const o of s.rings) { o.material.opacity = o.userData.rim ? 0.5 : 0.14; } for (const k of L) { for (const j of L) s.groups[j].visible = j === k; out[k] = snap(); } s.scene.background = bg; return out;
    }, LAYERS);
    for (const [k, v] of Object.entries(shots)) await save(Buffer.from(v.split(",")[1], "base64"), `layers/${k}-${t}`, 1800, 82); await p.context().close();
  }
  if (want("walk")) {
    const p = await page(t, "/studio?lon=77.5838&lat=12.9300&r=350&name=Jayanagar", { w: 1920, h: 1200, dpr: 1 }); await scene(p); await p.addStyleTag({ content: CLEAN }); await p.evaluate(() => window.__scene.startWalk()); await p.waitForTimeout(2500); await time(p, "2026-12-08", t === "light" ? 590 : 1067);
    // stand on the street with the most trees in view
    await p.evaluate(() => { const s = window.__scene, tr = s.site.trees, best = { v: -1 }; for (const r of s.site.roads) { if (!["residential", "tertiary", "secondary"].includes(r.c) || r.bridge) continue; for (let i = 0; i + 1 < r.line.length; i++) for (const g of [1, -1]) { const a = r.line[i], c = r.line[i + 1], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 25 || Math.hypot(...a) > 200) continue; const d = [((c[0] - a[0]) / L) * g, ((c[1] - a[1]) / L) * g], o = g > 0 ? a : c; let v = 0; for (const x of tr) { const e = [x.at[0] - o[0], x.at[1] - o[1]], f = e[0] * d[0] + e[1] * d[1], q = Math.abs(e[0] * d[1] - e[1] * d[0]); if (f > 9 && f < 90 && q > 4 && q < 18) v += x.h / (12 + f); } if (v > best.v) Object.assign(best, { v, o, d }); } } s.camera.position.set(best.o[0], s.ground(best.o) + 1.65, -best.o[1]); s.walk.yaw = Math.atan2(-best.d[0], best.d[1]); s.walk.pitch = 0.06; s.touch(); });
    await p.waitForTimeout(900); await save(await p.screenshot(), `walk-${t}`, 1920); await p.context().close();
  }
  if (want("city") || want("water")) {
    const p = await page(t, "/studio?lon=77.6235&lat=12.9800"); await p.waitForTimeout(9000); if (want("city")) { await p.addStyleTag({ content: CLEAN }); await p.waitForTimeout(500); await save(await p.screenshot(), `city-${t}`); }
    if (want("water")) { await p.goto(`${BASE}/studio?lon=77.6350&lat=12.9220`); await p.waitForTimeout(7000); await p.click('nav button:has-text("Water")'); await p.waitForTimeout(1500); await p.locator('input[type=range]').first().evaluate((r) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(r, "90"); r.dispatchEvent(new Event("input", { bubbles: true })); }); await p.mouse.move(1000, 500); for (let i = 0; i < 4; i++) { await p.mouse.wheel(0, 260); await p.waitForTimeout(350); } await p.waitForTimeout(4000); await save(await p.screenshot(), `water-${t}`); } await p.context().close();
  }
  if (want("build")) { const p = await page(t, "/studio?lon=77.5946&lat=13.1005&r=350&name=Yelahanka"); await scene(p); await p.click('nav button:has-text("Build")'); await p.click("text=50 × 80 ft"); await p.keyboard.press("Escape"); await p.click("text=Find a spot that fits"); await p.waitForTimeout(2500); await p.getByRole("radio", { name: "L", exact: true }).click(); await p.waitForTimeout(700); await save(await p.screenshot(), `build-${t}`); if (t === "dark") await time(p, "2026-12-08", 1067); await p.click("text=Stand at the gate"); await p.waitForTimeout(2600); await p.addStyleTag({ content: CLEAN }); await p.waitForTimeout(400); await save(await p.screenshot(), `gate-${t}`, 1920); await p.context().close(); }
  if (want("explode")) { const p = await page(t, "/studio?lon=77.6228&lat=12.9772&r=480&name=Halasuru"); await scene(p); await p.click('nav button:has-text("Layers")'); await p.click("text=Explode"); await p.waitForFunction(() => window.__scene.built.size === 21, null, { timeout: 60000 }); await p.waitForTimeout(2500); await save(await p.screenshot(), `explode-${t}`); await p.click("text=Side by side"); await p.waitForTimeout(2500); await save(await p.screenshot(), `plates-${t}`); await p.context().close(); }
}
if (want("og")) { // the link preview: the app's own tower, beside its name
  const p = await page("dark", "/studio?lon=77.6228&lat=12.9772&r=480&name=Halasuru", { w: 1200, h: 1260, dpr: 1 }); await scene(p); await p.waitForFunction(() => window.__scene.ready && window.__scene.built.size === 21, null, { timeout: 90000 }); await p.addStyleTag({ content: CLEAN });
  const tower = await p.evaluate(async () => { const s = window.__scene, keep = ["roofs", "vegetation", "heat", "flood", "people", "density", "use", "blocks", "contours"]; s.setInsets(0, 0.01); s.setTime("2026-12-08", 600); for (const k of ["green", "water", "transit", "trees", "roads"]) s.setLayer(k, false); s.setLayout("tower", 1.0); s.setPlates(Object.fromEntries(Object.keys(s.on).map((k) => [k, keep.includes(k)]))); s.setExplode(true); await new Promise((r) => setTimeout(r, 3500)); s.scene.getObjectByName("guide").visible = false; s.scene.background = null; s.renderer.setClearColor(0, 0); s.renderer.render(s.scene, s.camera); return s.renderer.domElement.toDataURL("image/png"); });
  const cut = await sharp(Buffer.from(tower.split(",")[1], "base64")).trim().png().toBuffer(); await p.setViewportSize({ width: 1200, height: 630 }); await p.goto(BASE); const mark = await p.evaluate(() => document.querySelector("header svg").outerHTML);
  await p.evaluate(([img, m]) => { document.body.innerHTML = `<div style="position:fixed;inset:0;z-index:99;overflow:hidden;background:radial-gradient(circle at 76% 46%,#1c3a2e,#0a120f 62%);color:#eaf2ec;font-family:var(--font-display,'Bricolage Grotesque Variable')"><img src="${img}" style="position:absolute;right:70px;top:50%;height:600px;transform:translateY(-50%)"><div style="position:absolute;left:72px;top:64px;display:flex;align-items:center;gap:16px;font-size:38px;font-weight:700">${m.replace(/width="\d+" height="\d+"/, 'width="50" height="50"')}Naksha</div><div style="position:absolute;left:72px;bottom:64px;width:620px"><div style="font-size:92px;line-height:.95;font-weight:800;letter-spacing:-.025em">Bengaluru, layer by layer.</div><div style="margin-top:26px;font-size:31px;line-height:1.3;color:#a9bbb1;font-family:'Instrument Sans Variable'">Walk it. Pull it apart. Plan on it.</div></div></div>`; }, [`data:image/png;base64,${cut.toString("base64")}`, mark]);
  await p.waitForTimeout(800); const i = await sharp(await p.screenshot()).jpeg({ quality: 88, mozjpeg: true }).toFile("public/og.jpg"); console.log("og.jpg", `${i.width}x${i.height}`, `${(i.size / 1024).toFixed(0)} KB`); await p.context().close();
}
if (want("sun")) { const p = await page("light", "/studio?lon=77.5955&lat=12.9718&r=380&name=Kasturba%20Road"); await scene(p); await p.addStyleTag({ content: CLEAN }); await p.evaluate(() => { const s = window.__scene; s.setInsets(0, 0.01); s.camera.position.copy(s.fit(s.home, 0)[0].multiplyScalar(0.62)); s.touch(); }); for (const [n, m] of [["07", 425], ["10", 600], ["13", 780], ["16", 960], ["17", 1050]]) { await time(p, "2026-12-21", m); await p.waitForTimeout(700); await save(await p.screenshot(), `sun-${n}`, 1600); } await p.context().close(); }
await b.close();
