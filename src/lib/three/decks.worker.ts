import { Decks, joinDecks, placePosts } from "../geo/decks";
import type { Deck, Pier } from "../geo/site";
import { flyover } from "./flyover";
import type { Shape } from "./mesher";

export interface Job { id: number; decks: Deck[]; piers: Pier[] }
export interface Solid { name: string; pos: Float32Array<ArrayBuffer>; nor: Float32Array<ArrayBuffer>; idx: Uint32Array<ArrayBuffer> }
/** Builds the flyovers of the city map away from the page, so moving the map never waits for them. */
self.onmessage = ({ data: { id, decks, piers } }: MessageEvent<Job>) => {
  const D = new Decks(joinDecks(decks)), f = flyover(D, placePosts(piers, D), () => 0, { bold: true }), all: [string, Shape][] = [["shade", f.shade], ["concrete", f.concrete], ["tar", f.tar], ["marks", f.marks], ["steel", f.rails], ...f.stripes], out = all.filter(([, m]) => m.count).map(([name, m]): Solid => ({ name, pos: new Float32Array(m.pos), nor: new Float32Array(m.nor), idx: new Uint32Array(m.idx) }));
  (self as unknown as Worker).postMessage({ id, out }, out.flatMap((s) => [s.pos.buffer, s.nor.buffer, s.idx.buffer]));
};
