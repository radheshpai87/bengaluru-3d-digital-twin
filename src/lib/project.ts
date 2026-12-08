import { z } from "zod";
import { KINDS, type KindId } from "./geo/kinds";
import { SHAPES, type Shape } from "./geo/shapes";
import { BOUNDS, MAX_SITE_RADIUS, MIN_SITE_RADIUS } from "./region";

export const FINISHES = ["plaster", "brick", "glass", "stone"] as const;
export type Finish = (typeof FINISHES)[number];
const Lon = z.number().min(BOUNDS.west).max(BOUNDS.east);
const Lat = z.number().min(BOUNDS.south).max(BOUNDS.north);

export const Site = z.object({ lon: Lon, lat: Lat, radius: z.number().min(MIN_SITE_RADIUS).max(MAX_SITE_RADIUS), name: z.string().max(200) });
export const Design = z.object({
  corners: z.array(z.tuple([Lon, Lat])).min(3).max(24),
  floors: z.number().int().min(1).max(60),
  floorHeight: z.number().min(2.4).max(6),
  roadWidth: z.number().min(3).max(60),
  far: z.number().min(0.25).max(6),
  // Added later, so older saved projects still open.
  shape: z.enum(Object.keys(SHAPES) as [Shape, ...Shape[]]).default("block"),
  size: z.number().min(0.4).max(1).default(1),
  wing: z.number().min(0.15).max(0.48).default(0.32),
  turn: z.number().int().min(0).max(3).default(0),
  stilt: z.boolean().default(false),
  kind: z.enum(Object.keys(KINDS) as [KindId, ...KindId[]]).default("house"),
  across: z.number().int().min(1).max(8).default(1),
  deep: z.number().int().min(1).max(10).default(1),
  gap: z.number().min(2).max(60).default(6),
  basements: z.number().int().min(0).max(3).default(0),
  home: z.number().min(25).max(500).default(100),
  finish: z.enum(FINISHES).default("plaster"),
  wallHeight: z.number().min(0).max(3).default(1.5),
  gateEdge: z.number().int().min(-1).max(23).default(-1),
  gateAt: z.number().min(-1).max(1).default(-1),
  gateWidth: z.number().min(2.4).max(9).default(3.5),
});
/** A project can start from a chat, before any site is open. */
export const ProjectState = z.object({ site: Site.nullable(), design: Design.nullable() });
export const ProjectInput = z.object({ name: z.string().trim().min(1, "Give the project a name").max(120), state: ProjectState });
export type Site = z.infer<typeof Site>;
export type Design = z.infer<typeof Design>;
export type ProjectState = z.infer<typeof ProjectState>;
