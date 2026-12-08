import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Again from "@/components/admin/Again";
import Admin from "@/components/admin/Admin";
import { adminState } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
export default async function Page() {
  const a = await adminState(); if (!a) notFound(); // to everyone else, signed in or not, this page does not exist
  return a.fresh ? <Admin me={{ name: a.user.name, email: a.user.email }} /> : <Again />;
}
