import { calculatePolygonAreaAndLengths } from "./land-due-diligence";

// Illustration only. This scale is not a legal setback calculation.
export function computeBuildingFootprint(corners: [number, number][], scale = 0.82): [number, number][] {
  const points = [...corners];
  if (points.length > 1 && points[0][0] === points.at(-1)![0] && points[0][1] === points.at(-1)![1]) points.pop();
  if (points.length < 3) return [];
  const cx = points.reduce((sum, point) => sum + point[0], 0) / points.length;
  const cy = points.reduce((sum, point) => sum + point[1], 0) / points.length;
  const footprint: [number, number][] = points.map(([x, y]) => [cx + (x - cx) * scale, cy + (y - cy) * scale]);
  return [...footprint, footprint[0]];
}

export function measureConceptualBuilding(corners: [number, number][], floors: number) {
  const plot = calculatePolygonAreaAndLengths(corners);
  const footprint = calculatePolygonAreaAndLengths(computeBuildingFootprint(corners));
  const totalFloorAreaSqFt = Math.round(footprint.areaSqFt * floors);
  return {
    footprintAreaSqFt: footprint.areaSqFt,
    totalFloorAreaSqFt,
    achievedFar: plot.areaSqFt > 0 ? Number((totalFloorAreaSqFt / plot.areaSqFt).toFixed(2)) : 0,
    groundCoveragePct: plot.areaSqFt > 0 ? Number((footprint.areaSqFt / plot.areaSqFt * 100).toFixed(2)) : 0,
  };
}
