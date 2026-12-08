"use client";
import dynamic from "next/dynamic";
import { Sheets } from "@/components/ui/Loader";

/** The models need a browser, so this never renders on the server. */
export default dynamic(() => import("./History"), { ssr: false, loading: () => <div className="fixed inset-0 grid place-items-center bg-bg" role="status" aria-label="Loading"><Sheets /></div> });
