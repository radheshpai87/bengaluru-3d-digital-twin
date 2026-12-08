import { Traffic, type Network, type Rush } from "./traffic";

/** Runs the simulation away from the page. Sends positions a few times a second; the scene glides between them. */
let t: Traffic | undefined, rate = 1, timer: ReturnType<typeof setTimeout> | undefined, flowAt = 0;
const DT = 0.25, post = self.postMessage.bind(self) as (m: unknown, o?: { transfer: Transferable[] }) => void;
function send(flow: boolean) { if (!t) return; const pos = t.snapshot(), lights = Uint8Array.from(t.lights, (l) => +t!.green(l.link)), f = flow ? t.flow() : undefined; post({ pos, lights, every: rate ? (DT * 1000) / rate : 0, ...(f ? { flow: f, stats: t.stats() } : {}) }, { transfer: [pos.buffer, lights.buffer, ...(f ? [f.buffer] : [])] as Transferable[] }); }
function loop() { clearTimeout(timer); if (!t || !rate) return; const a = performance.now(); t.step(DT); const now = performance.now(), due = now - flowAt > 1500; if (due) flowAt = now; send(due); timer = setTimeout(loop, Math.max(0, (DT * 1000) / rate - (performance.now() - a))); }
/** Fill the streets first, so the picture starts as a rush hour and not as an empty road. */
function warm(seconds: number, then: () => void) { if (!t) return; const a = performance.now(); while (seconds > 0 && performance.now() - a < 60) { t.step(DT); seconds -= DT; } timer = setTimeout(seconds > 0 ? () => warm(seconds, then) : then, 0); }
self.onmessage = (e: MessageEvent<{ net?: Network; rush?: Rush; rate?: number }>) => {
  const { net, rush, rate: r } = e.data; if (r !== undefined) rate = r;
  try {
    if (net) { t = new Traffic(net, rush ?? "evening"); clearTimeout(timer); const lights = t.lights.map(({ at, y, link }) => ({ at, y, dir: t!.facing(link) })); post({ streets: t.streets.map((s) => ({ c: s.c, line: s.line, y: s.y })), lamps: lights }); warm(300, () => { send(true); loop(); }); return; }
    if (t && rush) { t.setRush(rush); clearTimeout(timer); warm(180, () => { send(true); loop(); }); return; } if (t) loop();
  } catch (x) { post({ error: (x as Error).message }); }
};
