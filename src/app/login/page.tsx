import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AuthForm from "@/components/AuthForm";
import { currentUser } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Sign in" };
/** Only same-site paths, so a crafted link cannot send someone elsewhere after signing in. */
const safe = (n?: string) => (n && /^\/(?![/\\])[\w\-/?=&.%]*$/.test(n) ? n : "/studio");
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; new?: string }> }) {
  const q = await searchParams;
  const next = safe(typeof q.next === "string" ? q.next : undefined);
  if (await currentUser()) redirect(next);
  return <AuthForm next={next} create={q.new === "1"} />;
}
