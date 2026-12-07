import type { Metadata } from "next";
import Studio from "@/components/studio/Client";
import { currentUser } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Studio" };
export default async function Page() { return <Studio user={await currentUser()} />; }
