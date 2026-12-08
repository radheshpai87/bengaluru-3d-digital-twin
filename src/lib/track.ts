"use client";
import { box, NOISE, scrub, type Feature } from "./telemetry";

/** Sends counts from the browser in small batches. Off for anyone whose browser asks not to be tracked, or who switched it off on the privacy page. */
export const OPT_OUT = "naksha-no-counting";
export function counting() { try { const n = navigator as Navigator & { globalPrivacyControl?: boolean }; return !(n.doNotTrack === "1" || n.globalPrivacyControl || localStorage.getItem(OPT_OUT)); } catch { return false; } }
let queue: [string, string][] = [], timer: ReturnType<typeof setTimeout> | undefined, faults = 0;
const send = (b: object) => { try { navigator.sendBeacon("/api/t", JSON.stringify(b)); } catch { /* counting is never worth an error */ } };
export function flush() { clearTimeout(timer); timer = undefined; if (queue.length) { send({ c: queue.slice(0, 40) }); queue = []; } }
export function track(event: string, detail = "") { if (typeof window === "undefined" || !counting()) return; queue.push([event, detail]); if (queue.length >= 40) flush(); else timer ??= setTimeout(flush, 4000); }
export const used = (f: Feature) => track("use", f);
export const took = (what: "page" | "site", ms: number) => track(`t:${what}`, String(box(ms)));
export function fault(e: unknown, where = "") {
  const x = e instanceof Error ? e : new Error(String(e)); if (faults >= 5 || NOISE.test(`${x.name}: ${x.message}\n${x.stack ?? ""}`) || NOISE.test(x.message) || !counting()) return; faults++;
  send({ e: { m: scrub(`${x.name}: ${x.message}`), s: scrub(x.stack, 1200), p: scrub(where || location.pathname, 80) } });
}
