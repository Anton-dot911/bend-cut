import type { Point2D } from "./types";
import { validatePolygonContour, validatePartContourSet } from "./contours";
import type { PartContourSet, PolygonContour } from "./contours";

export interface CircleCurve { id: string; kind: "circle"; center: Point2D; radius: number }
export interface ArcCurve {
  id: string; kind: "arc"; center: Point2D; radius: number;
  /** Degrees from +X; direction controls the sweep. */
  startAngleDeg: number; endAngleDeg: number; direction: "cw" | "ccw";
}
export type AnalyticCurve = CircleCurve | ArcCurve;
export interface CircularHole { id: string; kind: "circle-hole"; center: Point2D; radius: number }
export interface CircularHoleSet {
  schemaVersion: 1; id: string; unit: "mm"; outer: PolygonContour; holes: CircularHole[];
}
export interface CurveValidationResult { valid: boolean; errors: string[] }

const EPSILON = 1e-9;
const finitePoint = (p: Point2D): boolean => !!p && typeof p === "object" &&
  Number.isFinite(p.x) && Number.isFinite(p.y);
const norm = (angle: number): number => ((angle % 360) + 360) % 360;

/** Positive angular travel in the requested direction. Equal start/end is zero, not a full circle. */
export function arcSweepDegrees(arc: ArcCurve): number {
  return arc.direction === "ccw"
    ? norm(norm(arc.endAngleDeg) - norm(arc.startAngleDeg))
    : norm(norm(arc.startAngleDeg) - norm(arc.endAngleDeg));
}
export function arcLength(arc: ArcCurve): number {
  return arc.radius * arcSweepDegrees(arc) * Math.PI / 180;
}
export function pointOnCircle(center: Point2D, radius: number, angleDeg: number): Point2D {
  const angle = angleDeg * Math.PI / 180;
  return { x: center.x + radius * Math.cos(angle), y: center.y + radius * Math.sin(angle) };
}
/** Tessellation is for screen preview only; never use it as manufacturing geometry. */
export function sampleArcForPreview(arc: ArcCurve, maxStepDeg = 5): Point2D[] {
  if (!validateAnalyticCurve(arc).valid) throw new Error("Cannot preview an invalid analytic arc");
  if (!Number.isFinite(maxStepDeg) || maxStepDeg <= 0 || maxStepDeg > 180) {
    throw new Error("Preview angular step must be greater than 0 and at most 180 degrees");
  }
  const sweep = arcSweepDegrees(arc);
  const count = Math.max(1, Math.ceil(sweep / maxStepDeg));
  const sign = arc.direction === "ccw" ? 1 : -1;
  return Array.from({ length: count + 1 }, (_, i) =>
    pointOnCircle(arc.center, arc.radius, arc.startAngleDeg + sign * sweep * i / count));
}
export function validateAnalyticCurve(curve: AnalyticCurve): CurveValidationResult {
  const errors: string[] = [];
  if (!curve || typeof curve !== "object" || Array.isArray(curve)) {
    return { valid: false, errors: ["Analytic curve must be an object"] };
  }
  if (typeof curve.id !== "string" || !curve.id.trim()) errors.push("Analytic curve ID is required");
  if (!finitePoint(curve.center)) errors.push("Curve center must contain finite coordinates");
  if (!Number.isFinite(curve.radius) || curve.radius <= 0) errors.push("Curve radius must be finite and positive");
  const raw = curve as unknown as Record<string, unknown>;
  if (raw.kind === "circle") return { valid: errors.length === 0, errors };
  if (raw.kind !== "arc") return { valid: false, errors: [...errors, "Unsupported analytic curve kind"] };
  const arc = curve as ArcCurve;
  if (!Number.isFinite(arc.startAngleDeg) || !Number.isFinite(arc.endAngleDeg)) {
    errors.push("Arc angles must be finite");
  } else if (raw.direction === "cw" || raw.direction === "ccw") {
    if (arcSweepDegrees(arc) <= EPSILON) {
      errors.push("Arc sweep must be greater than zero; use a circle for a full 360-degree contour");
    }
  }
  if (raw.direction !== "cw" && raw.direction !== "ccw") errors.push("Arc direction must be cw or ccw");
  return { valid: errors.length === 0, errors };
}

function pointLocation(p: Point2D, ring: Point2D[]): "inside" | "outside" | "boundary" {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[j], b = ring[i], dx = b.x - a.x, dy = b.y - a.y;
    const l2 = dx * dx + dy * dy;
    const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x-a.x)*dx+(p.y-a.y)*dy)/l2));
    if (Math.hypot(p.x-a.x-t*dx, p.y-a.y-t*dy) <= EPSILON) return "boundary";
    if ((a.y > p.y) !== (b.y > p.y) && p.x < dx*(p.y-a.y)/dy+a.x) inside = !inside;
  }
  return inside ? "inside" : "outside";
}
function distanceToBoundary(p: Point2D, ring: Point2D[]): number {
  let min = Infinity;
  for (let i=0;i<ring.length;i++) {
    const a=ring[i], b=ring[(i+1)%ring.length], dx=b.x-a.x, dy=b.y-a.y, l2=dx*dx+dy*dy;
    const t=l2===0?0:Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/l2));
    min=Math.min(min,Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy));
  }
  return min;
}

/**
 * Validates exact circular through-holes against the complete polygonal part
 * topology. A circle may neither intersect nor lie inside an existing polygon
 * opening. Circle-to-circle clearance is checked analytically.
 */
export function validateCircularHolesAgainstPart(
  contourSet: PartContourSet,
  holes: CircularHole[]
): CurveValidationResult {
  const errors: string[] = [];
  if (!contourSet || typeof contourSet !== "object" || Array.isArray(contourSet)) {
    return { valid: false, errors: ["Part contour set is required"] };
  }
  const partValidation = validatePartContourSet(contourSet);
  if (!partValidation.valid) {
    return { valid: false, errors: partValidation.errors.map(error => `Part contour set: ${error}`) };
  }
  if (!Array.isArray(holes)) return { valid: false, errors: ["Circular holes must be an array"] };
  const outer = contourSet.contours.find(contour => contour.role === "outer");
  const inner = contourSet.contours.filter(contour => contour.role === "inner");
  if (!outer) return { valid: false, errors: ["A polygonal outer contour is required"] };

  const ids = [contourSet.id, ...contourSet.contours.map(contour => contour.id)];
  holes.forEach((hole, index) => {
    if (!hole || typeof hole !== "object" || Array.isArray(hole)) {
      errors.push(`Circular hole ${index + 1} must be an object`);
      return;
    }
    if (typeof hole.id !== "string" || !hole.id.trim()) errors.push(`Circular hole ${index + 1} ID is required`);
    else ids.push(hole.id);
    if (hole.kind !== "circle-hole" || !finitePoint(hole.center) ||
        !Number.isFinite(hole.radius) || hole.radius <= 0) {
      errors.push(`Circular hole ${index + 1} has invalid center or radius`);
      return;
    }
    if (pointLocation(hole.center, outer.vertices) !== "inside" ||
        distanceToBoundary(hole.center, outer.vertices) <= hole.radius + EPSILON) {
      errors.push(`Circular hole ${index + 1} must lie strictly inside the outer contour without touching it`);
    }
    inner.forEach((opening, openingIndex) => {
      if (pointLocation(hole.center, opening.vertices) !== "outside" ||
          distanceToBoundary(hole.center, opening.vertices) <= hole.radius + EPSILON) {
        errors.push(`Circular hole ${index + 1} overlaps or touches polygon opening ${openingIndex + 1}`);
      }
    });
  });

  for (let i = 0; i < holes.length; i++) {
    for (let j = i + 1; j < holes.length; j++) {
      const a = holes[i], b = holes[j];
      if (!a || !b || !finitePoint(a.center) || !finitePoint(b.center) ||
          !Number.isFinite(a.radius) || !Number.isFinite(b.radius) || a.radius <= 0 || b.radius <= 0) continue;
      if (Math.hypot(a.center.x-b.center.x, a.center.y-b.center.y) <= a.radius+b.radius+EPSILON) {
        errors.push(`Circular holes ${i + 1} and ${j + 1} overlap or touch`);
      }
    }
  }
  if (ids.some(id => typeof id !== "string" || !id.trim()) || new Set(ids).size !== ids.length) {
    errors.push("Part and circular-hole entity IDs must be non-empty and unique");
  }
  return { valid: errors.length === 0, errors };
}

/** Legacy standalone validator retained for the original analytic-curve API. */
export function validateCircularHoleSet(set: CircularHoleSet): CurveValidationResult {
  if (!set || typeof set !== "object" || Array.isArray(set)) {
    return { valid: false, errors: ["Circular hole set must be an object"] };
  }
  const errors: string[] = [];
  if (set.schemaVersion !== 1) errors.push("Unsupported circular hole-set schema version");
  if (typeof set.id !== "string" || !set.id.trim()) errors.push("Circular hole-set ID is required");
  if (set.unit !== "mm") errors.push("Circular hole-set unit must be mm");
  if (!set.outer || set.outer.role !== "outer") {
    return { valid: false, errors: [...errors, "A valid polygonal outer contour is required"] };
  }
  const part: PartContourSet = { schemaVersion: 1, id: set.id, unit: "mm", contours: [set.outer] };
  const result = validateCircularHolesAgainstPart(part, set.holes);
  return { valid: errors.length === 0 && result.valid, errors: [...errors, ...result.errors] };
}
