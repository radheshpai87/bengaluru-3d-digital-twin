import type { Metadata } from "next";
import { Frame, H2, List, Text } from "@/components/site/Frame";
import { ISSUES, pageMeta, REPO } from "@/lib/site-info";

export const metadata: Metadata = pageMeta("/about", "About", "Who makes Naksha 3D, how its 3D map of Bengaluru is built from open data, and what it cannot tell you.");
export default function Page() {
  return (
    <Frame trail={[["Home", "/"]]}><h1 className="text-4xl font-extrabold leading-tight md:text-5xl">About Naksha 3D</h1>
      <Text>Naksha 3D is a 3D map of Bengaluru Urban and Bengaluru North districts. It is made for architects, builders, planners, students and anyone curious about a place before they act on it.</Text>
      <H2>Who makes it</H2><Text>It is an independent, open-source project. The code and the people behind it are on <a className="link" href={REPO}>GitHub</a>, under the MIT licence. It is not run by any government body, and it is not part of the government’s NAKSHA land survey programme.</Text>
      <H2>How it is built</H2><Text>Everything on the map starts as open data: building shapes from Overture Maps, heights from Google’s satellite estimates, trees from Meta and WRI’s canopy map, streets and metro from OpenStreetMap, and terrain, heat and greenery from Copernicus and Landsat. The scripts that download and join it are public, so anyone can check the work.</Text>
      <H2>How accurate it is</H2><List items={["Building heights are typically within 2.9 m, and about 11 m for towers. We checked them against 13,480 buildings whose height or floor count is mapped.", "The waterlogging map ranks places against each other. It is not a flood forecast.", "Traffic is simulated and tuned to the measured city speed for each hour. It is not live.", "Facades are drawn for scale. Shape and height are data."]} />
      <H2>What it does not do</H2><Text>It does not check who owns land, what it is zoned for or whether a building would be approved. Verify those on Bhoomi and Kaveri and with the planning authority.</Text>
      <H2>Get in touch</H2><Text>Report a mistake, ask a question or suggest something on <a className="link" href={ISSUES}>our GitHub page</a>.{process.env.CONTACT_EMAIL && <> You can also write to <a className="link" href={`mailto:${process.env.CONTACT_EMAIL}`}>{process.env.CONTACT_EMAIL}</a>.</>}</Text></Frame>
  );
}
export const dynamic = "force-dynamic";
