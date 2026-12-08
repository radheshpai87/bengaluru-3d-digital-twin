"use client";
import { useEffect, useState } from "react";
import { Switch } from "@/components/ui/bits";
import { OPT_OUT } from "@/lib/track";

/** Lets anyone, signed in or not, leave the daily totals. */
export default function CountingSwitch() {
  const [on, set] = useState<boolean | null>(null), [asked, setAsked] = useState(false);
  useEffect(() => { const n = navigator as Navigator & { globalPrivacyControl?: boolean }; setAsked(n.doNotTrack === "1" || !!n.globalPrivacyControl); try { set(!localStorage.getItem(OPT_OUT)); } catch { set(false); } }, []);
  if (on === null) return <div className="mt-4 h-14" />;
  return <div className="sheet mt-4 px-4 py-2">{asked ? <p className="py-2 text-sm text-muted">Your browser asks sites not to track you, so nothing is counted.</p> : <Switch label="Count my visits in the daily totals" on={on} onChange={(v) => { try { if (v) localStorage.removeItem(OPT_OUT); else localStorage.setItem(OPT_OUT, "1"); } catch { /* private window */ } set(v); }} />}</div>;
}
