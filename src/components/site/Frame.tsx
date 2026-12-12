import Link from "next/link";
import type { ReactNode } from "react";
import { LanguagePick } from "@/components/ui/Language";
import { Logo } from "@/components/ui/bits";
import { ThemeToggle } from "@/components/ui/theme";

const LINKS = [["Map", "/studio"], ["Metro station areas", "/metro"], ["Setback calculator", "/setback-calculator"], ["About", "/about"], ["Privacy", "/privacy"], ["Terms", "/terms"]] as const;
export function Footer({ built, wide }: { built?: string; wide?: boolean }) {
  return (
    <footer className="border-t border-line"><div className={`mx-auto flex ${wide ? "max-w-[96rem]" : "max-w-7xl"} flex-wrap items-start justify-between gap-8 px-5 py-10 text-sm text-muted md:px-10`}><div className="max-w-md"><Logo className="text-ink" /><p className="mt-3 leading-relaxed">© OpenStreetMap contributors, Overture Maps Foundation, Google, Microsoft, Meta and WRI, MOD Foundation, Copernicus, USGS, European Commission JRC, Open-Meteo.{built && ` Data built ${new Date(built).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}.`}</p><p className="mt-2 leading-relaxed">An independent open-source project. Not part of the government’s NAKSHA land survey programme.</p></div>
      <nav aria-label="Footer" className="grid grid-cols-2 gap-x-8 font-medium sm:grid-cols-3">{LINKS.map(([t, h]) => <Link key={h} prefetch={false} href={h} className="flex min-h-11 items-center hover:text-ink">{t}</Link>)}</nav></div></footer>
  );
}
/** Reading pages: a quiet header, a column of text and the shared footer. */
export function Frame({ children, trail, wide }: { children: ReactNode; trail?: [string, string][]; wide?: boolean }) {
  return (
    <><header className="border-b border-line"><div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 md:px-10"><Link prefetch={false} href="/" aria-label="Naksha 3D home"><Logo /></Link><div className="flex items-center gap-1"><LanguagePick /><ThemeToggle /><Link prefetch={false} href="/studio" className="btn-primary">Open the map</Link></div></div></header>
      <main className={`mx-auto px-5 py-10 md:px-10 md:py-16 ${wide ? "max-w-7xl" : "max-w-3xl"}`}>{trail && <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-2 text-sm text-muted">{trail.map(([t, h]) => <span key={h} className="flex items-center gap-2"><Link prefetch={false} href={h} className="link">{t}</Link><span aria-hidden>/</span></span>)}</nav>}{children}</main><Footer /></>
  );
}
export const H2 = ({ children }: { children: ReactNode }) => <h2 className="mb-3 mt-10 text-2xl font-bold">{children}</h2>;
export const Text = ({ children }: { children: ReactNode }) => <p className="mt-3 leading-relaxed text-muted">{children}</p>;
export const List = ({ items }: { items: ReactNode[] }) => <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-muted">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>;
