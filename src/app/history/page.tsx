import type { Metadata } from "next";
import { redirect } from "next/navigation";
import History from "@/components/history/Client";
import { ERAS } from "@/lib/history";
import { currentUser } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Bengaluru through time", robots: { index: false, follow: true } };
/** For signed-in people, like the map. */
export default async function Page({ searchParams }: { searchParams: Promise<{ year?: string | string[] }> }) {
  const { year } = await searchParams, y = ERAS.find((e) => String(e.year) === year)?.year; if (!(await currentUser())) redirect(`/login?next=${encodeURIComponent(y ? `/history?year=${y}` : "/history")}`);
  return <History start={y ?? ERAS[0].year} />;
}
