import type { Point2D } from "./types";

export type ContourRole = "outer" | "inner";

export interface PolygonContour {
  id: string;
  role: ContourRole;
  /** Ordered vertices; the closing edge from the last vertex to the first is implicit. */
  vertices: Point2D[];
}

export interface PartContourSet {
  schemaVersion: 1;
  id: string;
  unit: "mm";
  contours: PolygonContour[];
}

export interface ContourValidationResult {
  valid: boolean;
  errors: string[];
}

const EPSILON = 1e-9;
const samePoint = (a: Point2D, b: Point2D): boolean =>
  Math.abs(a.x - b.x) <= EPSILON && Math.abs(a.y - b.y) <= EPSILON;
const cross = (a: Point2D, b: Point2D, c: Point2D): number =>
  (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

function signedArea(vertices: Point2D[]): number {
  let area = 0;
  for (let i = 0; i < vertices.length; i++) {
    const a = vertices[i];
    const b = vertices[(i + 1) % vertices.length];
    area += a.x * b.y - b.x * a.y;
  }
  return area / 2;
}

function onSegment(p: Point2D, a: Point2D, b: Point2D): boolean {
  return Math.abs(cross(a, b, p)) <= EPSILON &&
    p.x >= Math.min(a.x, b.x) - EPSILON &&
    p.x <= Math.max(a.x, b.x) + EPSILON &&
    p.y >= Math.min(a.y, b.y) - EPSILON &&
    p.y <= Math.max(a.y, b.y) + EPSILON;
}

function segmentsIntersect(a: Point2D, b: Point2D, c: Point2D, d: Point2D): boolean {
  const abC = cross(a, b, c);
  const abD = cross(a, b, d);
  const cdA = cross(c, d, a);
  const cdB = cross(c, d, b);
  if (((abC > EPSILON && abD < -EPSILON) || (abC < -EPSILON && abD > EPSILON)) &&
      ((cdA > EPSILON && cdB < -EPSILON) || (cdA < -EPSILON && cdB > EPSILON))) return true;
  return (Math.abs(abC) <= EPSILON && onSegment(c, a, b)) ||
    (Math.abs(abD) <= EPSILON && onSegment(d, a, b)) ||
    (Math.abs(cdA) <= EPSILON && onSegment(a, c, d)) ||
    (Math.abs(cdB) <= EPSILON && onSegment(b, c, d));
}

function hasSelfIntersection(vertices: Point2D[]): boolean {
  const count = vertices.length;
  for (let i = 0; i < count; i++) {
    const a = vertices[i];
    const b = vertices[(i + 1) % count];
    for (let j = i + 1; j < count; j++) {
      // Consecutive edges share a permitted endpoint, including first/last.
      if (j === i || j === i + 1 || (i === 0 && j === count - 1)) continue;
      const c = vertices[j];
      const d = vertices[(j + 1) % count];
      if (segmentsIntersect(a, b, c, d)) return true;
    }
  }
  return false;
}

function pointLocation(point: Point2D, ring: Point2D[]): "inside" | "outside" | "boundary" {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[j];
    const b = ring[i];
    if (onSegment(point, a, b)) return "boundary";
    if ((a.y > point.y) !== (b.y > point.y) &&
        point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside;
    }
  }
  return inside ? "inside" : "outside";
}

function ringsIntersect(a: Point2D[], b: Point2D[]): boolean {
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) {
      if (segmentsIntersect(a[i], a[(i + 1) % a.length], b[j], b[(j + 1) % b.length])) return true;
    }
  }
  return false;
}

/** Validates one simple polygon ring. Ring closure is implicit, not duplicated in vertices. */
export function validatePolygonContour(contour: PolygonContour): ContourValidationResult {
  const errors: string[] = [];
  if (!contour.id.trim()) errors.push("Contour ID is required");
  if (contour.role !== "outer" && contour.role !== "inner") errors.push("Contour role is invalid");
  const vertices = contour.vertices;
  if (vertices.length < 3) errors.push("Contour must contain at least three vertices");
  if (vertices.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y))) {
    errors.push("Contour coordinates must be finite");
    return { valid: false, errors };
  }
  if (vertices.length >= 2 && samePoint(vertices[0], vertices[vertices.length - 1])) {
    errors.push("Do not repeat the first vertex to close a contour; closure is implicit");
  }
  for (let i = 0; i < vertices.length; i++) {
    if (samePoint(vertices[i], vertices[(i + 1) % vertices.length])) {
      errors.push(`Contour edge ${i + 1} has zero length`);
    }
  }
  if (Math.abs(signedArea(vertices)) <= EPSILON) errors.push("Contour area must be non-zero");
  if (vertices.length >= 3 && hasSelfIntersection(vertices)) {
    errors.push("Contour must not self-intersect");
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a single-part profile: exactly one outer ring and zero or more
 * strictly contained, non-touching, non-overlapping inner rings.
 * Coordinates are preserved as supplied; winding is not normalized.
 */
export function validatePartContourSet(part: PartContourSet): ContourValidationResult {
  const errors: string[] = [];
  if (part.schemaVersion !== 1) errors.push("Unsupported contour schema version");
  if (part.unit !== "mm") errors.push("Unsupported contour unit");
  if (!part.id.trim()) errors.push("Part contour-set ID is required");
  if (part.contours.length === 0) errors.push("Part must contain one outer contour");
  const ids = [part.id];
  for (const contour of part.contours) {
    ids.push(contour.id);
    errors.push(...validatePolygonContour(contour).errors);
  }
  if (new Set(ids).size !== ids.length) errors.push("Contour entity IDs must be unique");
  const outers = part.contours.filter((contour) => contour.role === "outer");
  const inners = part.contours.filter((contour) => contour.role === "inner");
  if (outers.length !== 1) errors.push("Part must contain exactly one outer contour");
  if (outers.length !== 1 || part.contours.some((c) => !validatePolygonContour(c).valid)) {
    return { valid: errors.length === 0, errors };
  }
  const outer = outers[0];
  for (const [index, hole] of inners.entries()) {
    if (ringsIntersect(outer.vertices, hole.vertices) ||
        hole.vertices.some((p) => pointLocation(p, outer.vertices) !== "inside")) {
      errors.push(`Inner contour ${index + 1} must lie strictly inside the outer contour without touching it`);
    }
  }
  for (let i = 0; i < inners.length; i++) {
    for (let j = i + 1; j < inners.length; j++) {
      const a = inners[i].vertices;
      const b = inners[j].vertices;
      if (ringsIntersect(a, b) || pointLocation(a[0], b) !== "outside" ||
          pointLocation(b[0], a) !== "outside") {
        errors.push(`Inner contours ${i + 1} and ${j + 1} must not overlap, contain, or touch each other`);
      }
    }
  }
  return { valid: errors.length === 0, errors };
}
