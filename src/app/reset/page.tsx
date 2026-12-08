import type { Metadata } from "next";
import Reset from "./Reset";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false, follow: false }, referrer: "no-referrer" };
export default function Page() { return <Reset />; }
