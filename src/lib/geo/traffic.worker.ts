import type { Hour } from "./hours";
import { Traffic, type Network } from "./traffic";

/** Runs the simulation away from the page. Sends positions a few times a second; the scene glides between them. */
let t: Traffic | undefined, rate = 1, timer: ReturnType<typeof setTimeout> | undefined, flowAt = 0, share = 1;
const DT = 0.25, post = self.postMessage.bind(self) as (m: unknown, o?: { transfer: Transferable[] }) => void;
function send(flow: boolean) { if (!t) return; const pos = t.snapshot(), lights = Uint8Array.from(t.lights, (l) => +t!.green(l.link)), f = flow ? t.flow() : undefined; post({ pos, lights, every: rate ? (DT * 1000) / rate : 0, ...(f ? { flow: f, stats: t.stats() } : {}) }, { transfer: [pos.buffer, lights.buffer, ...(f ? [f.buffer] : [])] as Transferable[] }); }
function loop() { clearTimeout(timer); if (!t || !rate) return; const a = performance.now(); t.step(DT); const now = performance.now(), due = now - flowAt > 1500; if (due) flowAt = now; send(due); timer = setTimeout(loop, Math.max(0, (DT * 1000) / rate - (performance.now() - a))); }
/** Fill the streets first, so the picture starts with queues where they belong. */
function warm(seconds: number, then: () => void) { if (!t) return; const a = performance.now(); while (seconds > 0 && performance.now() - a < 60) { t.step(DT); seconds -= DT; } timer = setTimeout(seconds > 0 ? () => warm(seconds, then) : then, 0); }
self.onmessage = (e: MessageEvent<{ net?: Network; hour?: Hour; rate?: number }>) => {
  const { net, hour, rate: r } = e.data; if (r !== undefined) rate = r;
  try {
    if (net) { share = hour?.share ?? 1; t = new Traffic(net, hour ?? { kmh: 13.3, share: 1 }); clearTimeout(timer); const lights = t.lights.map(({ at, y, link }) => ({ at, y, dir: t!.facing(link) })); post({ streets: t.streets.map((s) => ({ c: s.c, line: s.line, y: s.y })), lamps: lights }); warm(300, () => { send(true); loop(); }); return; }
    if (t && hour) { const far = Math.abs(hour.share - share) > 0.03; share = hour.share; t.setHour(hour); if (far || !rate) { clearTimeout(timer); warm(far ? 90 : 0, () => { t!.cut(); send(true); loop(); }); return; } } if (t) loop();
  } catch (x) { post({ error: (x as Error).message }); }
};
