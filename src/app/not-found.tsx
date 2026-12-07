import Link from "next/link";
import { Mark } from "@/components/ui/bits";

export default function NotFound() {
  return <main className="grid min-h-dvh place-items-center p-6 text-center"><div><div className="mx-auto w-fit"><Mark size={48} /></div><h1 className="mt-6 text-3xl font-bold">Off the map</h1><p className="mt-2 text-muted">There is no page at this address.</p><Link href="/studio" className="btn-primary mt-6">Open the map</Link></div></main>;
}
