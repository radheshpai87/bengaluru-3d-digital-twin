"use client";
import dynamic from "next/dynamic";
import { Mark } from "@/components/ui/bits";

/** The map needs a browser, so the studio never renders on the server. */
export default dynamic(() => import("./Studio"), { ssr: false, loading: () => <div className="fixed inset-0 grid place-items-center bg-bg" role="status" aria-label="Loading the studio"><Mark size={52} /></div> });
