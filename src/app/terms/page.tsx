import type { Metadata } from "next";
import { Frame, H2, List, Text } from "@/components/site/Frame";
import { pageMeta, REPO } from "@/lib/site-info";

export const metadata: Metadata = pageMeta("/terms", "Terms of use", "What you may use Naksha 3D for, what you should not rely on it for, and the credits its map data needs.");
export default function Page() {
  return (
    <Frame trail={[["Home", "/"]]}><h1 className="text-4xl font-extrabold leading-tight md:text-5xl">Terms of use</h1><p className="only-translated mt-3 rounded-md bg-ink/5 px-3 py-2 text-sm text-muted">This is a translation. Where it differs from the English page, the English page applies.</p><Text>Last changed 8 December 2026.</Text>
      <H2>What it is for</H2><Text>Naksha 3D is for early design, study and curiosity. It is not a survey, a legal record, a building sanction, a flood forecast or professional advice. Check anything important with the right authority or a qualified person before you spend money or build.</Text>
      <H2>No promises</H2><Text>It is provided as it is, with no guarantee that it is accurate, complete or always available. As far as the law allows, the people who make it are not responsible for losses that come from relying on it.</Text>
      <H2>Your account and work</H2><List items={["Keep your password to yourself.", "What you design is yours.", "Do not try to break in, overload the service, or copy the map files in bulk. The scripts that build them are public."]} />
      <H2>Map data and credits</H2><Text>The map data belongs to its sources and keeps their terms. Keep “© OpenStreetMap contributors, Overture Maps” with anything you export and publish. The licences of some layers, including drains, lakes, wards and satellite pictures, may not allow commercial use. <a className="link" href={`${REPO}#%EF%B8%8F-where-the-data-comes-from`}>See the full list</a>.</Text>
      <H2>The code</H2><Text>The software is open source under the <a className="link" href={`${REPO}/blob/main/LICENSE`}>MIT licence</a>.</Text></Frame>
  );
}
