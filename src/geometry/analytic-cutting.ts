import {
  validateAnalyticContourSet,
  type AnalyticContourSet,
  type AnalyticContour,
  type AnalyticContourSegment
} from "./analytic-contours";
import { validateAnalyticContourTopology } from "./analytic-contour-topology";
import type { CircularHole } from "./curves";
import type { Point2D } from "./types";

export interface AnalyticCuttingLine {
  id: string;
  sourceSegmentId: string;
  kind: "LINE";
  start: Point2D;
  end: Point2D;
}
export interface AnalyticCuttingArc {
  id: string;
  sourceSegmentId: string;
  kind: "ARC";
  center: Point2D;
  radius: number;
  startAngleDeg: number;
  endAngleDeg: number;
  direction: "cw" | "ccw";
}
export type AnalyticCuttingSegment = AnalyticCuttingLine | AnalyticCuttingArc;

export interface AnalyticCuttingContour {
  id: string;
  role: "outer" | "inner";
  sourceContourId: string;
  segments: AnalyticCuttingSegment[];
}
export interface AnalyticCuttingCircle {
  id: string;
  sourceCircleId: string;
  center: Point2D;
  radius: number;
}

/** Lossless nominal geometry projection. It is not a compensated toolpath. */
export interface AnalyticCuttingGeometryV1 {
  schemaVersion: 1;
  units: "mm";
  geometryKind: "nominal";
  id: string;
  sourceContourSetId: string;
  contours: AnalyticCuttingContour[];
  circles: AnalyticCuttingCircle[];
}
export interface AnalyticCuttingGeometryValidationResult {
  valid: boolean;
  errors: string[];
}

const finitePoint = (point: unknown): point is Point2D =>
  !!point && typeof point === "object" && !Array.isArray(point) &&
  Number.isFinite((point as Point2D).x) && Number.isFinite((point as Point2D).y);
const nonEmpty = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;
const derivedId = (sourceSetId: string, sourceEntityId: string): string =>
  `cut:${sourceSetId}:${sourceEntityId}`;

function hasOnlyKeys(value: object, allowed: string[]): boolean {
  return Object.keys(value).every(key => allowed.includes(key));
}

function sourceCirclesAreValid(circles: CircularHole[]): boolean {
  return Array.isArray(circles) && circles.every(circle =>
    !!circle && typeof circle === "object" && !Array.isArray(circle) &&
    nonEmpty(circle.id) && circle.kind === "circle-hole" &&
    finitePoint(circle.center) && Number.isFinite(circle.radius) && circle.radius > 0
  );
}

/**
 * Creates an immutable-by-convention, deterministic projection of validated
 * analytic contours. Circular holes are copied as exact center/radius entities;
 * their part-clearance validation remains the responsibility of the source
 * drawing document validator.
 */
export function buildAnalyticCuttingGeometryV1(
  source: AnalyticContourSet,
  sourceCircles: CircularHole[] = [],
  geometryId = `${source?.id ?? "invalid"}:analytic-cutting-v1`
): AnalyticCuttingGeometryV1 {
  const sourceValidation = validateAnalyticContourSet(source);
  if (!sourceValidation.valid) {
    throw new Error(`Source analytic contour set is invalid: ${sourceValidation.errors.join("; ")}`);
  }
  const topologyValidation = validateAnalyticContourTopology(source);
  if (!topologyValidation.valid) {
    throw new Error(`Source analytic contour topology is invalid: ${topologyValidation.errors.join("; ")}`);
  }
  if (!sourceCirclesAreValid(sourceCircles)) {
    throw new Error("Source circular holes must contain unique, finite, positive-radius circle entities");
  }
  if (!nonEmpty(geometryId)) throw new Error("Analytic cutting geometry ID is required");

  const sourceIds = new Set([
    source.id,
    ...source.contours.flatMap(contour => [
      contour.id,
      ...contour.segments.map(segment => segment.id)
    ])
  ]);
  const circleIds = sourceCircles.map(circle => circle.id);
  if (circleIds.some(id => sourceIds.has(id)) || new Set(circleIds).size !== circleIds.length) {
    throw new Error("Source circle IDs must be unique across the source geometry");
  }

  return {
    schemaVersion: 1,
    units: "mm",
    geometryKind: "nominal",
    id: geometryId,
    sourceContourSetId: source.id,
    contours: source.contours.map(contour => ({
      id: derivedId(source.id, contour.id),
      role: contour.role,
      sourceContourId: contour.id,
      segments: contour.segments.map(segment => toCuttingSegment(source.id, segment))
    })),
    circles: sourceCircles.map(circle => ({
      id: derivedId(source.id, circle.id),
      sourceCircleId: circle.id,
      center: { ...circle.center },
      radius: circle.radius
    }))
  };
}

function toCuttingSegment(sourceSetId: string, segment: AnalyticContourSegment): AnalyticCuttingSegment {
  if (segment.kind === "line") {
    return {
      id: derivedId(sourceSetId, segment.id),
      sourceSegmentId: segment.id,
      kind: "LINE",
      start: { ...segment.start },
      end: { ...segment.end }
    };
  }
  return {
    id: derivedId(sourceSetId, segment.id),
    sourceSegmentId: segment.id,
    kind: "ARC",
    center: { ...segment.center },
    radius: segment.radius,
    startAngleDeg: segment.startAngleDeg,
    endAngleDeg: segment.endAngleDeg,
    direction: segment.direction
  };
}

/**
 * Validates untrusted or persisted cutting geometry and proves exact,
 * ordered one-to-one correspondence with its analytic source.
 * No tolerance or coordinate normalization is used for correspondence.
 */
export function validateAnalyticCuttingGeometryV1(
  geometry: AnalyticCuttingGeometryV1,
  source: AnalyticContourSet,
  sourceCircles: CircularHole[] = []
): AnalyticCuttingGeometryValidationResult {
  const errors: string[] = [];
  if (!geometry || typeof geometry !== "object" || Array.isArray(geometry)) {
    return { valid: false, errors: ["Analytic cutting geometry must be an object"] };
  }
  if (!hasOnlyKeys(geometry, ["schemaVersion", "units", "geometryKind", "id", "sourceContourSetId", "contours", "circles"])) {
    errors.push("Analytic cutting geometry contains unsupported fields");
  }
  if (geometry.schemaVersion !== 1) errors.push("Unsupported analytic cutting geometry schema version");
  if (geometry.units !== "mm") errors.push("Analytic cutting geometry units must be mm");
  if (geometry.geometryKind !== "nominal") errors.push("Analytic cutting geometry must be nominal");
  if (!nonEmpty(geometry.id) || !nonEmpty(geometry.sourceContourSetId)) {
    errors.push("Analytic cutting geometry and source IDs are required");
  }
  const sourceValidation = validateAnalyticContourSet(source);
  if (!sourceValidation.valid) errors.push("Supplied analytic source contour set is invalid");
  if (sourceValidation.valid) {
    const topology = validateAnalyticContourTopology(source);
    if (!topology.valid) errors.push("Supplied analytic source contour topology is invalid");
  }
  if (geometry.sourceContourSetId !== source?.id) errors.push("Source contour-set ID does not match");
  if (!Array.isArray(geometry.contours)) errors.push("Analytic cutting contours must be an array");
  if (!Array.isArray(geometry.circles)) errors.push("Analytic cutting circles must be an array");
  if (!sourceCirclesAreValid(sourceCircles)) errors.push("Source circular holes are malformed");

  if (!Array.isArray(geometry.contours) || !Array.isArray(geometry.circles) ||
      !Array.isArray(source?.contours) || !sourceCirclesAreValid(sourceCircles)) {
    return { valid: false, errors };
  }

  if (geometry.contours.length !== source.contours.length) {
    errors.push("Analytic cutting contour count does not match source");
  }
  geometry.contours.forEach((contour, index) => {
    const sourceContour = source.contours[index];
    if (!contour || typeof contour !== "object" || Array.isArray(contour)) {
      errors.push(`Cutting contour ${index + 1} must be an object`);
      return;
    }
    if (!hasOnlyKeys(contour, ["id", "role", "sourceContourId", "segments"])) {
      errors.push(`Cutting contour ${index + 1} contains unsupported fields`);
    }
    if (!sourceContour) {
      errors.push(`Cutting contour ${index + 1} has no source contour`);
      return;
    }
    if (contour.id !== derivedId(source.id, sourceContour.id) ||
        contour.sourceContourId !== sourceContour.id ||
        contour.role !== sourceContour.role) {
      errors.push(`Cutting contour ${index + 1} identity, source, or role does not match`);
    }
    if (!Array.isArray(contour.segments)) {
      errors.push(`Cutting contour ${index + 1} segments must be an array`);
      return;
    }
    if (contour.segments.length !== sourceContour.segments.length) {
      errors.push(`Cutting contour ${index + 1} segment count does not match source`);
    }
    contour.segments.forEach((segment, segmentIndex) => {
      const sourceSegment = sourceContour.segments[segmentIndex];
      if (!segment || typeof segment !== "object" || Array.isArray(segment)) {
        errors.push(`Cutting segment ${index + 1}.${segmentIndex + 1} must be an object`);
        return;
      }
      const allowedSegmentKeys = segment.kind === "LINE"
        ? ["id", "sourceSegmentId", "kind", "start", "end"]
        : ["id", "sourceSegmentId", "kind", "center", "radius", "startAngleDeg", "endAngleDeg", "direction"];
      if (!hasOnlyKeys(segment, allowedSegmentKeys)) {
        errors.push(`Cutting segment ${index + 1}.${segmentIndex + 1} contains unsupported fields`);
      }
      if (!sourceSegment) {
        errors.push(`Cutting segment ${index + 1}.${segmentIndex + 1} has no source segment`);
        return;
      }
      if (!sameSegment(segment, source.id, sourceSegment)) {
        errors.push(`Cutting segment ${index + 1}.${segmentIndex + 1} does not exactly match source`);
      }
    });
  });

  if (geometry.circles.length !== sourceCircles.length) {
    errors.push("Analytic cutting circle count does not match source");
  }
  geometry.circles.forEach((circle, index) => {
    if (circle && typeof circle === "object" && !Array.isArray(circle) &&
        !hasOnlyKeys(circle, ["id", "sourceCircleId", "center", "radius"])) {
      errors.push(`Cutting circle ${index + 1} contains unsupported fields`);
    }
    const sourceCircle = sourceCircles[index];
    if (!circle || typeof circle !== "object" || Array.isArray(circle) ||
        !sourceCircle || circle.id !== derivedId(source.id, sourceCircle.id) ||
        circle.sourceCircleId !== sourceCircle.id || !finitePoint(circle.center) ||
        circle.center.x !== sourceCircle.center.x || circle.center.y !== sourceCircle.center.y ||
        circle.radius !== sourceCircle.radius) {
      errors.push(`Cutting circle ${index + 1} does not exactly match source`);
    }
  });

  const entityIds = [
    geometry.id,
    ...geometry.contours.flatMap(contour => [
      contour?.id,
      ...(Array.isArray(contour?.segments) ? contour.segments.map(segment => segment?.id) : [])
    ]),
    ...geometry.circles.map(circle => circle?.id)
  ];
  if (entityIds.some(id => !nonEmpty(id)) || new Set(entityIds).size !== entityIds.length) {
    errors.push("Analytic cutting entity IDs must be non-empty and unique");
  }
  return { valid: errors.length === 0, errors };
}

function sameSegment(
  candidate: AnalyticCuttingSegment,
  sourceSetId: string,
  source: AnalyticContourSegment
): boolean {
  const common = candidate.id === derivedId(sourceSetId, source.id) &&
    candidate.sourceSegmentId === source.id;
  if (!common) return false;
  if (source.kind === "line") {
    return candidate.kind === "LINE" &&
      finitePoint(candidate.start) && finitePoint(candidate.end) &&
      candidate.start.x === source.start.x && candidate.start.y === source.start.y &&
      candidate.end.x === source.end.x && candidate.end.y === source.end.y;
  }
  return candidate.kind === "ARC" &&
    finitePoint(candidate.center) &&
    candidate.center.x === source.center.x && candidate.center.y === source.center.y &&
    candidate.radius === source.radius &&
    candidate.startAngleDeg === source.startAngleDeg &&
    candidate.endAngleDeg === source.endAngleDeg &&
    candidate.direction === source.direction;
}
