/** Fetches the map's code before it is asked for: when someone points at a link to it, or has nothing else to wait for. */
export const fetchStudio = () => { void import("./Studio").catch(() => {}); };
export const whenIdle = (f: () => void, after: number) => { const t = setTimeout(() => { if ("requestIdleCallback" in window) requestIdleCallback(f, { timeout: 4000 }); else f(); }, after); return () => clearTimeout(t); };
