import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AuthForm from "@/components/AuthForm";
import { OAUTH_ERRORS, safeNext } from "@/lib/oauth";
import { currentUser } from "@/lib/server/auth";
import { enabled } from "@/lib/server/oauth";

export const metadata: Metadata = { title: "Sign in", description: "Sign in or create a free account to open the 3D map of Bengaluru.", alternates: { canonical: "/login" }, robots: { index: false, follow: true } };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; new?: string; error?: string }> }) {
  const q = await searchParams, next = safeNext(q.next);
  if (await currentUser()) redirect(next);
  return <AuthForm next={next} create={q.new === "1"} social={enabled()} error={typeof q.error === "string" && Object.hasOwn(OAUTH_ERRORS, q.error) ? OAUTH_ERRORS[q.error] : ""} />;
}
