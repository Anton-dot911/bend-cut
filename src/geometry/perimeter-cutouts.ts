import { buildDrawingDocumentV3 } from "./document";
import type { AnalyticContour, AnalyticContourSegment } from "./analytic-contours";
import type { CircularHole } from "./curves";
import type { buildSteppedPerimeter } from "./perimeter-stepped";

/** Coordinates in the developed XY plane, origin at the lower-left tangent base corner. */
export type PerimeterCutout =
  | { kind: "circle"; x: number; y: number; diameter: number }
  | { kind: "rectangle"; x: number; y: number; width: number; height: number; radius: number };

export function buildRectangularOpening(
  opening: Extract<PerimeterCutout, { kind: "rectangle" }>, id: string
): AnalyticContour {
  const { x, y, width, height, radius: r } = opening;
  if (![x, y, width, height, r, x + width, y + height].every(Number.isFinite) ||
      width <= 0 || height <= 0 || r < 0 || r >= Math.min(width, height) / 2) {
    throw new Error("Opening: invalid dimensions or corner radius (must be less than half the shorter side)");
  }
  const segments: AnalyticContourSegment[] = [];
  const line = (ax: number, ay: number, bx: number, by: number) => {
    segments.push({ id: id + ":" + segments.length, kind: "line", start: { x: ax, y: ay }, end: { x: bx, y: by } });
  };
  const arc = (cx: number, cy: number, startAngleDeg: number, endAngleDeg: number) => {
    if (r === 0) return;
    segments.push({ id: id + ":" + segments.length, kind: "arc", center: { x: cx, y: cy }, radius: r,
      startAngleDeg, endAngleDeg, direction: "ccw" });
  };
  const right = x + width, top = y + height;
  line(x + r, y, right - r, y);
  arc(right - r, y + r, 270, 0);
  line(right, y + r, right, top - r);
  arc(right - r, top - r, 0, 90);
  line(right - r, top, x + r, top);
  arc(x + r, top - r, 90, 180);
  line(x, top - r, x, y + r);
  arc(x + r, y + r, 180, 270);
  return { id, role: "inner", segments };
}

/** Validate all through-cut features against the complete nominal flat perimeter.
 * Bend axes remain separate; this step does not certify formability. */
export function buildPerimeterCutoutDocument(
  perimeter: ReturnType<typeof buildSteppedPerimeter>, cutouts: PerimeterCutout[], id = "perimeter-cutouts"
) {
  const contours = [...perimeter.contourSet.contours];
  const circles: CircularHole[] = [];
  let removedArea = 0;
  cutouts.forEach((cutout, i) => {
    const featureId = id + ":feature:" + i;
    if (cutout.kind === "circle") {
      if (![cutout.x, cutout.y, cutout.diameter].every(Number.isFinite) || cutout.diameter <= 0) {
        throw new Error("Hole: invalid center or diameter");
      }
      const radius = cutout.diameter / 2;
      circles.push({ id: featureId, kind: "circle-hole", center: { x: cutout.x, y: cutout.y }, radius });
      removedArea += Math.PI * radius * radius;
    } else if (cutout.kind === "rectangle") {
      contours.push(buildRectangularOpening(cutout, featureId));
      removedArea += cutout.width * cutout.height - (4 - Math.PI) * cutout.radius ** 2;
    } else throw new Error("Unsupported cutout");
  });
  const document = buildDrawingDocumentV3({ ...perimeter.contourSet, contours }, circles, [], id);
  const netArea = perimeter.area - removedArea;
  if (!Number.isFinite(netArea) || netArea <= 0) throw new Error("Invalid net area");
  return { document, netArea };
}
