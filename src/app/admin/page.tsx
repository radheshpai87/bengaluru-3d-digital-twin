import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import Again from "@/components/admin/Again";
import Admin from "@/components/admin/Admin";
import { adminState, currentUser } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
export default async function Page() {
  const a = await adminState(); if (!a) { if (!(await currentUser())) redirect("/login?next=/admin"); notFound(); }
  return a.fresh ? <Admin me={a.user} /> : <Again />;
}
