import { existsSync } from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Studio from "@/components/studio/Client";
import { OAUTH_ERRORS } from "@/lib/oauth";
import { currentUser } from "@/lib/server/auth";
import { TILES } from "@/lib/server/files";
import { settings } from "@/lib/server/settings";

export const metadata: Metadata = { title: "Studio", robots: { index: false, follow: true } };
/** The map is for signed-in people. Someone with a link to a site comes back to it after signing in. */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [user, q, { notice: banner }] = await Promise.all([currentUser(), searchParams, settings()]), p = new URLSearchParams(Object.entries(q).flatMap(([k, v]) => (typeof v === "string" && k !== "error" ? [[k, v]] : []))).toString();
  if (!user) redirect(`/login?next=${encodeURIComponent(p ? `/studio?${p}` : "/studio")}`);
  return <Studio banner={banner} user={{ name: user.name, email: user.email, ...(user.admin ? { admin: true } : {}) }} sewers={existsSync(path.join(TILES, "pipes.pmtiles"))} notice={typeof q.error === "string" && Object.hasOwn(OAUTH_ERRORS, q.error) ? OAUTH_ERRORS[q.error] : null} />;
}
