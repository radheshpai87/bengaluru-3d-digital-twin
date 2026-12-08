"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useStudio } from "./store";

type State = ReturnType<typeof useStudio.getState>;
/**
 * The studio's state, drawing a component again only when something it actually read has changed.
 * While the clock runs or traffic reports, the state changes many times a second: without this, every panel and bar would be redrawn each time.
 */
export function useParts(): State {
  const used = useRef(new Set<keyof State>()), kept = useRef<State>(useStudio.getState()), drawing = useRef(true); drawing.current = true;
  const [get] = useState(() => () => { const now = useStudio.getState(), was = kept.current; if (now !== was) for (const k of used.current) if (now[k] !== was[k]) { kept.current = now; break; } return kept.current; });
  const s = useSyncExternalStore(useStudio.subscribe, get, get); useEffect(() => { drawing.current = false; });
  // Read during drawing: remember it. Read later, from a click or an effect: give what is true at that moment.
  return new Proxy(s, { get(t, k: string) { const key = k as keyof State; if (drawing.current) { used.current.add(key); return t[key]; } return useStudio.getState()[key]; } });
}
