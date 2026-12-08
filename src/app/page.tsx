import { readFile } from "node:fs/promises";
import path from "node:path";
import Landing, { type Meta } from "@/components/landing/Landing";
import { currentUser } from "@/lib/server/auth";
import { TILES } from "@/lib/server/files";

/** Counts come from the data build, so the page never claims more than the map holds. */
const meta = () => readFile(path.join(TILES, "meta.json"), "utf8").then((t) => JSON.parse(t) as Meta).catch(() => null);
export default async function Page() { const [m, u] = await Promise.all([meta(), currentUser().catch(() => null)]); return <Landing meta={m} signedIn={!!u} />; }
