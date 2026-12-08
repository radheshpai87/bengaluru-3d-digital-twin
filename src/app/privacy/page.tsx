import type { Metadata } from "next";
import { Frame, H2, List, Text } from "@/components/site/Frame";
import { ISSUES, pageMeta } from "@/lib/site-info";

export const metadata: Metadata = pageMeta("/privacy", "Privacy", "What Naksha stores about you, which services see a request, and how to delete your account.");
export default function Page() {
  return (
    <Frame trail={[["Home", "/"]]}><h1 className="text-4xl font-extrabold leading-tight md:text-5xl">Privacy</h1><Text>Last changed 8 December 2026. Naksha has no advertising, no analytics and no trackers. This page lists everything it keeps.</Text>
      <H2>What we store</H2><List items={["Your name and email address, if you sign up with an email.", "Your password as a one-way hash. Nobody can read it back.", "If you use Google, GitHub or another service: the ID it gives for you, your name, and your email only when that service says it is verified. We do not keep access to your account there.", "The projects you save: a place, a plot and a building design.", "A count of recent sign-in attempts, kept against your email or network address for up to an hour, to stop password guessing."]} />
      <H2>Cookies and your browser</H2><List items={["One cookie keeps you signed in for up to 14 days.", "A second one lasts ten minutes while you sign in with another service.", "Your light or dark choice stays in your browser."]} />
      <H2>Which other services see a request</H2><List items={["Copilot: your messages and the open site’s name go to Groq to be answered. We do not save them.", "Weather, air and climate: our server asks Open-Meteo about the area, rounded to about 5 km or more. It does not send anything about you.", "Address search: when our own index finds nothing and you press Enter, our server passes the search words to OpenStreetMap’s Nominatim.", "Satellite picture: when you switch it on, your browser loads it straight from Esri, which sees your network address.", "Sign-in services: only if you choose one."]} />
      <H2>Deleting it</H2><Text>Open the map, click your initial at the top right and choose “Delete account”. Your account, projects and sign-ins are removed at once and cannot be brought back. Server backups, if the person running this site keeps them, may hold a copy for longer.</Text>
      <H2>Questions</H2><Text>{process.env.CONTACT_EMAIL ? <>Write to <a className="link" href={`mailto:${process.env.CONTACT_EMAIL}`}>{process.env.CONTACT_EMAIL}</a>.</> : <>Ask on <a className="link" href={ISSUES}>our GitHub page</a>. It is public, so leave out anything personal.</>}</Text></Frame>
  );
}
export const dynamic = "force-dynamic";
