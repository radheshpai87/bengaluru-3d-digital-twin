/** How far the first picture is. Kept tiny and free of other code, so the loading screen can show it before the app itself has arrived. */
interface Boot { at: number; say: string; up: boolean }
const START: Boot = { at: 0.08, say: "Opening the map", up: true };
let s = START, asked = 0, got = 0; const subs = new Set<() => void>();
const put = (p: Partial<Boot>) => { const at = Math.max(s.at, p.at ?? 0), n = { ...s, ...p, at }; if (n.at === s.at && n.say === s.say && n.up === s.up) return; s = n; subs.forEach((f) => f()); };
const share = () => { if (s.up) put({ at: 0.3 + 0.6 * (got / Math.max(asked, 12)) }); };

export const boot = {
  get: () => s, first: () => START, sub: (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; },
  say: (say: string) => put({ say }),
  /** Nothing can be counted while the code itself is coming, so the bar creeps on by less and less. */
  creep: () => { if (s.up && s.at < 0.28) put({ at: s.at + (0.28 - s.at) * 0.09 }); },
  /** Map files asked for and received. The bar is their share, and never runs backwards. */
  asked: () => { asked++; }, got: () => { got++; share(); },
  /** The first picture is complete: take the loading screen away. */
  done: () => { if (s.up) put({ at: 1, up: false }); },
  again: () => { asked = got = 0; s = START; subs.forEach((f) => f()); },
};
