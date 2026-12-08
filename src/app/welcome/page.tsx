import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { anyUser } from "@/lib/server/auth";
import Welcome from "./Welcome";

export const metadata: Metadata = { title: "Make this account yours", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
export default async function Page() { const u = await anyUser(); if (!u) notFound(); if (!u.temp) redirect("/studio"); return <Welcome email={u.email ?? ""} />; }
