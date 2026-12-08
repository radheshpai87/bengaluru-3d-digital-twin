"use client";
import dynamic from "next/dynamic";
import { useEffect, type ComponentProps } from "react";
import { Curtain } from "@/components/ui/Loader";
import { boot } from "@/lib/boot";
import { warm } from "@/lib/geo/warm";
import type StudioType from "./Studio";

/** The map needs a browser, so the studio never renders on the server. The loading screen does, and stays until the first picture is complete. */
const Studio = dynamic(() => import("./Studio"), { ssr: false });
export default function Client(p: ComponentProps<typeof StudioType>) { useEffect(() => { warm(); return () => boot.again(); }, []); return <><Studio {...p} /><Curtain /></>; }
