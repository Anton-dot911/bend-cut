import type { Point2D } from "./types";
import {
  ANALYTIC_CONTOUR_TOLERANCE_MM,
  analyticArcSweepDegrees,
  analyticSegmentEnd,
  analyticSegmentIntersections,
  analyticSegmentStart,
  type AnalyticArcSegment,
  type AnalyticContour,
  type AnalyticContourSegment,
  type AnalyticContourSet,
  type AnalyticContourValidationResult
} from "./analytic-contours";

export type AnalyticPointLocation = "inside" | "outside" | "boundary";

const DEG = Math.PI / 180;
const normalize = (value: number): number => ((value % 360) + 360) % 360;
const distance = (a: Point2D, b: Point2D): number => Math.hypot(a.x - b.x, a.y - b.y);

function arcParameter(angle: number, arc: AnalyticArcSegment): number {
  const travelled = arc.direction === "ccw"
    ? normalize(angle - arc.startAngleDeg)
    : normalize(arc.startAngleDeg - angle);
  return travelled / analyticArcSweepDegrees(arc);
}

function pointOnSegment(point: Point2D, segment: AnalyticContourSegment, tolerance: number): boolean {
  if (segment.kind === "line") {
    const dx = segment.end.x - segment.start.x;
    const dy = segment.end.y - segment.start.y;
    const length2 = dx * dx + dy * dy;
    const t = ((point.x - segment.start.x) * dx + (point.y - segment.start.y) * dy) / length2;
    if (t < -tolerance / Math.sqrt(length2) || t > 1 + tolerance / Math.sqrt(length2)) return false;
    return distance(point, {
      x: segment.start.x + t * dx,
      y: segment.start.y + t * dy
    }) <= tolerance;
  }
  const radial = distance(point, segment.center);
  if (Math.abs(radial - segment.radius) > tolerance) return false;
  const angle = Math.atan2(point.y - segment.center.y, point.x - segment.center.x) / DEG;
  const t = arcParameter(angle, segment);
  return t >= -tolerance / Math.max(segment.radius, tolerance) &&
    t <= 1 + tolerance / Math.max(segment.radius, tolerance);
}

/**
 * Classifies a point against a connected analytic line/arc ring.
 * Uses exact line and circle intersections; arcs are never tessellated.
 * Horizontal-ray crossings use a half-open parameter interval to avoid
 * double-counting shared vertices. Tangential contacts do not change parity.
 */
export function classifyPointInAnalyticContour(
  point: Point2D,
  contour: AnalyticContour,
  tolerance = ANALYTIC_CONTOUR_TOLERANCE_MM
): AnalyticPointLocation {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y) ||
      !Number.isFinite(tolerance) || tolerance < 0) return "outside";

  for (const segment of contour.segments) {
    if (pointOnSegment(point, segment, tolerance)) return "boundary";
  }

  let crossings = 0;
  for (const segment of contour.segments) {
    if (segment.kind === "line") {
      const a = segment.start, b = segment.end;
      if ((a.y <= point.y && b.y > point.y) || (b.y <= point.y && a.y > point.y)) {
        const x = a.x + (point.y - a.y) * (b.x - a.x) / (b.y - a.y);
        if (x > point.x) crossings++;
      }
      continue;
    }

    const arc = segment;
    const ratio = (point.y - arc.center.y) / arc.radius;
    if (ratio < -1 || ratio > 1) continue;
    const base = Math.asin(Math.max(-1, Math.min(1, ratio))) / DEG;
    const candidates = [normalize(base), normalize(180 - base)];
    const sweep = analyticArcSweepDegrees(arc);
    const directionSign = arc.direction === "ccw" ? 1 : -1;
    const seen: number[] = [];

    for (const angle of candidates) {
      const t = arcParameter(angle, arc);
      const parameterTolerance = tolerance / Math.max(arc.radius * DEG, tolerance);
      if (t < -parameterTolerance || t >= 1 - parameterTolerance) continue;
      if (seen.some(previous => Math.abs(previous - t) <= parameterTolerance)) continue;
      seen.push(t);

      const radians = angle * DEG;
      const dyDt = arc.radius * Math.cos(radians) * directionSign * sweep * DEG;
      // A horizontal tangency touches the ray but does not cross it.
      if (Math.abs(dyDt) <= tolerance) continue;
      const x = arc.center.x + arc.radius * Math.cos(radians);
      if (x > point.x) crossings++;
    }
  }

  return crossings % 2 === 1 ? "inside" : "outside";
}

/**
 * Validates all relationships between analytic contours.
 * Requires each contour to have passed validateAnalyticContour first.
 */
export function validateAnalyticContourTopology(
  set: AnalyticContourSet,
  tolerance = ANALYTIC_CONTOUR_TOLERANCE_MM
): AnalyticContourValidationResult {
  const errors: string[] = [];
  if (!set || !Array.isArray(set.contours) || set.contours.length === 0) {
    return { valid: false, errors: ["Analytic contour set must contain contours"] };
  }
  if (!Number.isFinite(tolerance) || tolerance < 0) {
    return { valid: false, errors: ["Topology tolerance must be finite and non-negative"] };
  }
  const outers = set.contours.filter(contour => contour.role === "outer");
  const inners = set.contours.filter(contour => contour.role === "inner");
  if (outers.length !== 1) errors.push("Topology requires exactly one outer contour");
  if (outers.length === 1) {
    const outer = outers[0];
    for (const inner of inners) {
      if (contoursIntersect(outer, inner, tolerance)) {
        errors.push(`Inner contour "${inner.id}" touches or crosses the outer contour`);
        continue;
      }
      const probe = analyticSegmentStart(inner.segments[0]);
      if (classifyPointInAnalyticContour(probe, outer, tolerance) !== "inside") {
        errors.push(`Inner contour "${inner.id}" is not strictly inside the outer contour`);
      }
    }
  }

  for (let i = 0; i < inners.length; i++) {
    for (let j = i + 1; j < inners.length; j++) {
      const a = inners[i], b = inners[j];
      if (contoursIntersect(a, b, tolerance)) {
        errors.push(`Inner contours "${a.id}" and "${b.id}" touch, cross, or overlap`);
        continue;
      }
      const aProbe = analyticSegmentStart(a.segments[0]);
      const bProbe = analyticSegmentStart(b.segments[0]);
      if (classifyPointInAnalyticContour(aProbe, b, tolerance) === "inside" ||
          classifyPointInAnalyticContour(bProbe, a, tolerance) === "inside") {
        errors.push(`Inner contours "${a.id}" and "${b.id}" are nested`);
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

function contoursIntersect(a: AnalyticContour, b: AnalyticContour, tolerance: number): boolean {
  for (const first of a.segments) {
    for (const second of b.segments) {
      if (analyticSegmentIntersections(first, second, tolerance).length > 0) return true;
    }
  }
  return false;
}
