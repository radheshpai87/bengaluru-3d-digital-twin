"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { pageOf, sourceOf } from "@/lib/telemetry";
import { fault, flush, took, track } from "@/lib/track";

/** Counts page views, how fast public pages show, and errors. See the privacy page for what that means. */
export default function Telemetry() {
  const path = usePathname(), first = useRef(true), admin = path.startsWith("/admin") || path.startsWith("/reset");
  useEffect(() => {
    if (admin) return; track("view", pageOf(path)); if (!first.current) return; first.current = false;
    const s = sourceOf(document.referrer, location.host); if (s) track("from", s); if (s) track("device", matchMedia("(pointer: coarse)").matches ? (Math.min(screen.width, screen.height) < 600 ? "Phone" : "Tablet") : "Computer");
  }, [path, admin]);
  useEffect(() => {
    const bad = (e: ErrorEvent) => fault(e.error ?? e.message), lost = (e: PromiseRejectionEvent) => fault(e.reason), hide = () => { if (document.visibilityState === "hidden") { paint(); flush(); } }; let last = 0, ob: PerformanceObserver | undefined;
    const paint = () => { if (last) took("page", last); last = 0; ob?.disconnect(); };
    // Largest paint, on reading pages only: the map draws on a canvas, where this number means nothing.
    if (!location.pathname.startsWith("/studio") && !location.pathname.startsWith("/admin") && document.visibilityState === "visible") try { ob = new PerformanceObserver((l) => { for (const e of l.getEntries()) last = e.startTime; }); ob.observe({ type: "largest-contentful-paint", buffered: true }); addEventListener("pointerdown", paint, { once: true }); } catch { /* not every browser reports it */ }
    addEventListener("error", bad); addEventListener("unhandledrejection", lost); document.addEventListener("visibilitychange", hide); addEventListener("pagehide", flush);
    return () => { ob?.disconnect(); removeEventListener("pointerdown", paint); removeEventListener("error", bad); removeEventListener("unhandledrejection", lost); document.removeEventListener("visibilitychange", hide); removeEventListener("pagehide", flush); };
  }, []);
  return null;
}
