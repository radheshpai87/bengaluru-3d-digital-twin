import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AuthForm from "@/components/AuthForm";
import { OAUTH_ERRORS, safeNext } from "@/lib/oauth";
import { anyUser } from "@/lib/server/auth";
import { enabled } from "@/lib/server/oauth";
import { settings } from "@/lib/server/settings";

export const metadata: Metadata = { title: "Sign in", description: "Sign in or create a free account to open the 3D map of Bengaluru.", alternates: { canonical: "/login" }, robots: { index: false, follow: true } };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; new?: string; error?: string }> }) {
  const q = await searchParams, next = safeNext(q.next);
  const u = await anyUser(); if (u) redirect(u.temp ? "/welcome" : next);
  const { signups } = await settings();
  return <AuthForm next={next} create={signups && q.new === "1"} open={signups} contact={process.env.CONTACT_EMAIL ?? ""} social={enabled()} error={typeof q.error === "string" && Object.hasOwn(OAUTH_ERRORS, q.error) ? OAUTH_ERRORS[q.error] : ""} />;
}
