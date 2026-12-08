"""Bengaluru in March 1791, from the British army's own plan of the town and fort it had just stormed."""
from town1791 import *

rng = np.random.default_rng(1791); R = 1180; C = S([(750, 1130)])[0]; disc = Point(C).buffer(R, 64); T = Town(1791); f = fill(T); water = shapely.union_all([S.poly(q) for q in WATER]); road, garden = f["road"], f["garden"]
huts = [S.poly(q).difference(f["solid"]).intersection(disc) for q in HUTS]
for q in huts: T.scatter(q, 9.5, (4.5, 7), (4, 5.5), (2.2, 3), 2)
inner, outer = S.line(INNER), S.line(OUTER); hedge = Polygon(np.vstack([S(OUTER), S(INNER)[::-1]])).buffer(0).difference(shapely.union_all([road.buffer(2), inner.buffer(4), outer.buffer(9)])).intersection(disc); walls, towers = defences(disc)
moat = S.poly(MOAT).difference(S.poly(FORT).buffer(5)).difference(road.buffer(3)).difference(water); open_ = disc.difference(shapely.union_all([S.poly(TOWN), S.poly(MOAT), hedge, water, road.buffer(6), outer.buffer(14)] + huts))
trees = plant(rng, garden.intersection(disc), 8, (6, 12)) + plant(rng, open_, 62, (5, 11)) + plant(rng, shapely.union_all(f["town"]).buffer(-15), 26, (5, 9), lambda p: not T.near(p, 2.5)) + plant(rng, shapely.union_all(huts), 24, (6, 10), lambda p: not T.near(p, 2))
shrubs = [[x, y, h] for x, y, h in plant(rng, hedge, 8.5, (1.8, 3.4))]; print("thorn bushes", len(shrubs))
save(1791, shrubs=[int(round(v * 10)) for t in shrubs for v in t], c=[round(float(v), 1) for v in C], r=R, town=rings(S.poly(TOWN)), fort=rings(S.poly(FORT)), water=rings(water.intersection(disc)), hedge=rings(hedge), moat=rings(moat), garden=rings(garden.intersection(disc)), roads=[{"w": w, "line": ints(p.coords)} for w, L in ROADS.items() for l in L for p in shapely.get_parts(S.line(l).intersection(disc)) if p.length > 3], walls=walls, towers=towers, tanks=f["tanks"], houses=T.out, trees=trees, traced=f["named"], names=[[n, *(round(float(v)) for v in S([(x, y)])[0]), t] for n, x, y, t in NAMES])
