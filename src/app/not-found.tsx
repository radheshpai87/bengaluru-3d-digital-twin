import type { Metadata } from "next";
import Link from "next/link";
import { Mark } from "@/components/ui/bits";

export const metadata: Metadata = { title: "Page not found", description: "There is no page at this address." };
export default function NotFound() {
  return <main className="grid min-h-dvh place-items-center p-6 text-center"><div><div className="mx-auto w-fit"><Mark size={48} /></div><h1 className="mt-6 text-3xl font-bold">Off the map</h1><p className="mt-2 text-muted">There is no page at this address.</p><p className="mt-6 flex justify-center gap-3"><Link href="/" className="btn-line">Home</Link><Link href="/studio" className="btn-primary">Open the map</Link></p></div></main>;
}
