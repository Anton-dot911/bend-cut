import type { Point2D } from "./types";

export type AnalyticContourRole = "outer" | "inner";

export interface AnalyticLineSegment {
  id: string;
  kind: "line";
  start: Point2D;
  end: Point2D;
}

export interface AnalyticArcSegment {
  id: string;
  kind: "arc";
  center: Point2D;
  radius: number;
  /** Angles in degrees measured counter-clockwise from +X. */
  startAngleDeg: number;
  endAngleDeg: number;
  direction: "cw" | "ccw";
}

export type AnalyticContourSegment = AnalyticLineSegment | AnalyticArcSegment;

export interface AnalyticContour {
  id: string;
  role: AnalyticContourRole;
  /** Ordered connected segments. Closure from last end to first start is implicit. */
  segments: AnalyticContourSegment[];
}

export interface AnalyticContourSet {
  schemaVersion: 1;
  id: string;
  unit: "mm";
  contours: AnalyticContour[];
}

export interface AnalyticContourValidationResult {
  valid: boolean;
  errors: string[];
}

export const ANALYTIC_CONTOUR_TOLERANCE_MM = 1e-9;

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const finitePoint = (p: Point2D): boolean =>
  !!p && typeof p === "object" && !Array.isArray(p) &&
  Number.isFinite(p.x) && Number.isFinite(p.y);
const distance = (a: Point2D, b: Point2D): number => Math.hypot(a.x - b.x, a.y - b.y);
const normalize = (angle: number): number => ((angle % 360) + 360) % 360;
const cross = (ax: number, ay: number, bx: number, by: number): number => ax * by - ay * bx;

export function analyticArcSweepDegrees(arc: AnalyticArcSegment): number {
  return arc.direction === "ccw"
    ? normalize(arc.endAngleDeg - arc.startAngleDeg)
    : normalize(arc.startAngleDeg - arc.endAngleDeg);
}

export function analyticSegmentStart(segment: AnalyticContourSegment): Point2D {
  if (segment.kind === "line") return { ...segment.start };
  const angle = segment.startAngleDeg * DEG;
  return {
    x: segment.center.x + segment.radius * Math.cos(angle),
    y: segment.center.y + segment.radius * Math.sin(angle)
  };
}

export function analyticSegmentEnd(segment: AnalyticContourSegment): Point2D {
  if (segment.kind === "line") return { ...segment.end };
  const angle = segment.endAngleDeg * DEG;
  return {
    x: segment.center.x + segment.radius * Math.cos(angle),
    y: segment.center.y + segment.radius * Math.sin(angle)
  };
}

function angleOnArc(angleDeg: number, arc: AnalyticArcSegment, toleranceDeg: number): boolean {
  const sweep = analyticArcSweepDegrees(arc);
  const travelled = arc.direction === "ccw"
    ? normalize(angleDeg - arc.startAngleDeg)
    : normalize(arc.startAngleDeg - angleDeg);
  return travelled <= sweep + toleranceDeg || Math.abs(travelled - 360) <= toleranceDeg;
}

function validSegment(segment: unknown): segment is AnalyticContourSegment {
  if (!segment || typeof segment !== "object" || Array.isArray(segment)) return false;
  const raw = segment as Record<string, unknown>;
  if (typeof raw.id !== "string" || !raw.id.trim()) return false;
  if (raw.kind === "line") {
    const line = segment as AnalyticLineSegment;
    return finitePoint(line.start) && finitePoint(line.end) &&
      distance(line.start, line.end) > ANALYTIC_CONTOUR_TOLERANCE_MM;
  }
  if (raw.kind === "arc") {
    const arc = segment as AnalyticArcSegment;
    return finitePoint(arc.center) && Number.isFinite(arc.radius) && arc.radius > 0 &&
      Number.isFinite(arc.startAngleDeg) && Number.isFinite(arc.endAngleDeg) &&
      (arc.direction === "cw" || arc.direction === "ccw") &&
      analyticArcSweepDegrees(arc) > 1e-12 &&
      analyticArcSweepDegrees(arc) < 360;
  }
  return false;
}

function pointOnLine(point: Point2D, line: AnalyticLineSegment, tolerance: number): boolean {
  const dx = line.end.x - line.start.x, dy = line.end.y - line.start.y;
  const lengthSquared = dx * dx + dy * dy;
  const t = ((point.x - line.start.x) * dx + (point.y - line.start.y) * dy) / lengthSquared;
  if (t < -tolerance || t > 1 + tolerance) return false;
  const projection = { x: line.start.x + t * dx, y: line.start.y + t * dy };
  return distance(point, projection) <= tolerance;
}

function pointOnArc(point: Point2D, arc: AnalyticArcSegment, tolerance: number): boolean {
  const radial = distance(point, arc.center);
  if (Math.abs(radial - arc.radius) > tolerance) return false;
  const angle = Math.atan2(point.y - arc.center.y, point.x - arc.center.x) / DEG;
  const angularTolerance = Math.max(1e-10, tolerance / Math.max(arc.radius, tolerance) / DEG);
  return angleOnArc(angle, arc, angularTolerance);
}

function uniquePoints(points: Point2D[], tolerance: number): Point2D[] {
  const result: Point2D[] = [];
  for (const point of points) {
    if (!result.some(existing => distance(existing, point) <= tolerance)) result.push(point);
  }
  return result;
}

function lineLineIntersections(a: AnalyticLineSegment, b: AnalyticLineSegment, tolerance: number): Point2D[] {
  const rx = a.end.x - a.start.x, ry = a.end.y - a.start.y;
  const sx = b.end.x - b.start.x, sy = b.end.y - b.start.y;
  const qx = b.start.x - a.start.x, qy = b.start.y - a.start.y;
  const denominator = cross(rx, ry, sx, sy);
  const scale = Math.max(1, Math.hypot(rx, ry) * Math.hypot(sx, sy));
  if (Math.abs(denominator) <= tolerance * scale) {
    if (Math.abs(cross(qx, qy, rx, ry)) > tolerance * Math.max(1, Math.hypot(rx, ry))) return [];
    return uniquePoints([a.start, a.end, b.start, b.end]
      .filter(point => pointOnLine(point, a, tolerance) && pointOnLine(point, b, tolerance)), tolerance);
  }
  const t = cross(qx, qy, sx, sy) / denominator;
  const u = cross(qx, qy, rx, ry) / denominator;
  if (t < -tolerance || t > 1 + tolerance || u < -tolerance || u > 1 + tolerance) return [];
  return [{ x: a.start.x + t * rx, y: a.start.y + t * ry }];
}

function lineArcIntersections(line: AnalyticLineSegment, arc: AnalyticArcSegment, tolerance: number): Point2D[] {
  const dx = line.end.x - line.start.x, dy = line.end.y - line.start.y;
  const fx = line.start.x - arc.center.x, fy = line.start.y - arc.center.y;
  const aa = dx * dx + dy * dy;
  const bb = 2 * (fx * dx + fy * dy);
  const cc = fx * fx + fy * fy - arc.radius * arc.radius;
  let discriminant = bb * bb - 4 * aa * cc;
  const discTolerance = tolerance * Math.max(1, bb * bb, Math.abs(4 * aa * cc));
  if (discriminant < -discTolerance) return [];
  if (Math.abs(discriminant) <= discTolerance) discriminant = 0;
  const root = Math.sqrt(Math.max(0, discriminant));
  const candidates = discriminant === 0
    ? [-bb / (2 * aa)]
    : [(-bb - root) / (2 * aa), (-bb + root) / (2 * aa)];
  return uniquePoints(candidates
    .filter(t => t >= -tolerance && t <= 1 + tolerance)
    .map(t => ({ x: line.start.x + t * dx, y: line.start.y + t * dy }))
    .filter(point => pointOnArc(point, arc, tolerance)), tolerance);
}

function arcArcIntersections(a: AnalyticArcSegment, b: AnalyticArcSegment, tolerance: number): Point2D[] {
  const dx = b.center.x - a.center.x, dy = b.center.y - a.center.y;
  const d = Math.hypot(dx, dy);
  if (d <= tolerance && Math.abs(a.radius - b.radius) <= tolerance) {
    const endpoints = [analyticSegmentStart(a), analyticSegmentEnd(a), analyticSegmentStart(b), analyticSegmentEnd(b)];
    return uniquePoints(endpoints.filter(point => pointOnArc(point, a, tolerance) && pointOnArc(point, b, tolerance)), tolerance);
  }
  if (d > a.radius + b.radius + tolerance || d < Math.abs(a.radius - b.radius) - tolerance || d <= tolerance) return [];
  const along = (a.radius * a.radius - b.radius * b.radius + d * d) / (2 * d);
  let heightSquared = a.radius * a.radius - along * along;
  if (heightSquared < -tolerance * Math.max(1, a.radius * a.radius)) return [];
  heightSquared = Math.max(0, heightSquared);
  const height = Math.sqrt(heightSquared);
  const baseX = a.center.x + along * dx / d;
  const baseY = a.center.y + along * dy / d;
  const offsetX = -dy * height / d;
  const offsetY = dx * height / d;
  const candidates = height <= tolerance
    ? [{ x: baseX, y: baseY }]
    : [{ x: baseX + offsetX, y: baseY + offsetY }, { x: baseX - offsetX, y: baseY - offsetY }];
  return candidates.filter(point => pointOnArc(point, a, tolerance) && pointOnArc(point, b, tolerance));
}

export function analyticSegmentIntersections(
  a: AnalyticContourSegment,
  b: AnalyticContourSegment,
  tolerance = ANALYTIC_CONTOUR_TOLERANCE_MM
): Point2D[] {
  if (!validSegment(a) || !validSegment(b) || !Number.isFinite(tolerance) || tolerance < 0) return [];
  if (a.kind === "line" && b.kind === "line") return lineLineIntersections(a, b, tolerance);
  if (a.kind === "line" && b.kind === "arc") return lineArcIntersections(a, b, tolerance);
  if (a.kind === "arc" && b.kind === "line") return lineArcIntersections(b, a, tolerance);
  return arcArcIntersections(a as AnalyticArcSegment, b as AnalyticArcSegment, tolerance);
}

/**
 * Validates segment structure, endpoint continuity, and non-adjacent intersections.
 * This first-stage validator deliberately does not certify inter-contour containment.
 */
export function validateAnalyticContour(
  contour: AnalyticContour,
  tolerance = ANALYTIC_CONTOUR_TOLERANCE_MM
): AnalyticContourValidationResult {
  const errors: string[] = [];
  if (!contour || typeof contour !== "object" || Array.isArray(contour)) {
    return { valid: false, errors: ["Analytic contour must be an object"] };
  }
  if (typeof contour.id !== "string" || !contour.id.trim()) errors.push("Analytic contour ID is required");
  if (contour.role !== "outer" && contour.role !== "inner") errors.push("Analytic contour role is invalid");
  if (!Array.isArray(contour.segments) || contour.segments.length < 2) {
    return { valid: false, errors: [...errors, "Analytic contour must contain at least two segments"] };
  }
  if (!Number.isFinite(tolerance) || tolerance < 0) {
    return { valid: false, errors: [...errors, "Analytic contour tolerance must be finite and non-negative"] };
  }
  const segments = contour.segments;
  segments.forEach((segment, index) => {
    if (!validSegment(segment)) errors.push(`Segment ${index + 1} has invalid kind, ID, coordinates, radius, angles, or length`);
  });
  if (segments.some(segment => !validSegment(segment))) return { valid: false, errors };
  const ids = segments.map(segment => segment.id);
  if (new Set(ids).size !== ids.length) errors.push("Analytic contour segment IDs must be unique");
  for (let i = 0; i < segments.length; i++) {
    const current = segments[i], next = segments[(i + 1) % segments.length];
    const gap = distance(analyticSegmentEnd(current), analyticSegmentStart(next));
    if (gap > tolerance) errors.push(`Segments ${i + 1} and ${(i + 1) % segments.length + 1} are disconnected (gap ${gap} mm)`);
  }
  for (let i = 0; i < segments.length; i++) {
    for (let j = i + 1; j < segments.length; j++) {
      const adjacent = j === i + 1 || (i === 0 && j === segments.length - 1);
      const intersections = analyticSegmentIntersections(segments[i], segments[j], tolerance);
      if (!adjacent && intersections.length > 0) {
        errors.push(`Segments ${i + 1} and ${j + 1} intersect or touch`);
      } else if (adjacent && intersections.length > 0) {
        const shared = j === i + 1
          ? analyticSegmentEnd(segments[i])
          : analyticSegmentEnd(segments[j]);
        if (intersections.some(point => distance(point, shared) > tolerance)) {
          errors.push(`Adjacent segments ${i + 1} and ${j + 1} overlap or intersect beyond their shared endpoint`);
        }
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

/** Validates IDs and every contour independently. Cross-contour nesting is a later topology stage. */
export function validateAnalyticContourSet(
  set: AnalyticContourSet,
  tolerance = ANALYTIC_CONTOUR_TOLERANCE_MM
): AnalyticContourValidationResult {
  if (!set || typeof set !== "object" || Array.isArray(set)) {
    return { valid: false, errors: ["Analytic contour set must be an object"] };
  }
  const errors: string[] = [];
  if (set.schemaVersion !== 1) errors.push("Unsupported analytic contour-set schema version");
  if (typeof set.id !== "string" || !set.id.trim()) errors.push("Analytic contour-set ID is required");
  if (set.unit !== "mm") errors.push("Analytic contour-set unit must be mm");
  if (!Array.isArray(set.contours) || set.contours.length === 0) {
    return { valid: false, errors: [...errors, "Analytic contour set must contain contours"] };
  }
  const ids = [set.id];
  set.contours.forEach((contour, index) => {
    if (contour && typeof contour.id === "string") ids.push(contour.id);
    if (contour && Array.isArray(contour.segments)) {
      contour.segments.forEach(segment => {
        if (segment && typeof segment.id === "string") ids.push(segment.id);
      });
    }
    const result = validateAnalyticContour(contour, tolerance);
    errors.push(...result.errors.map(error => `Contour ${index + 1}: ${error}`));
  });
  if (ids.some(id => typeof id !== "string" || !id.trim()) || new Set(ids).size !== ids.length) {
    errors.push("Analytic contour-set, contour, and segment IDs must be non-empty and globally unique");
  }
  if (set.contours.filter(contour => contour?.role === "outer").length !== 1) {
    errors.push("Analytic contour set must contain exactly one outer contour");
  }
  return { valid: errors.length === 0, errors };
}
