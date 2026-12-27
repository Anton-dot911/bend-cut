import {
  GEOMETRY_TOLERANCE,
  type BendDirection,
  type BendStation,
  type GeometryBuildInput,
  type GeometryDocument,
  type GeometryValidationResult,
  type LineSegment,
  type Point2D
} from "./types";
import { validateGeometryDocument } from "./validate";

const isFinitePositive = (value: number): boolean =>
  Number.isFinite(value) && value > 0;

function assertInput(input: GeometryBuildInput): BendDirection[] {
  if (!Array.isArray(input.straightSegments) || input.straightSegments.length === 0) {
    throw new Error("At least one straight segment is required");
  }
  if (!Array.isArray(input.bendAllowances) || !Array.isArray(input.bendAnglesDeg)) {
    throw new Error("Bend allowances and bend angles must be arrays");
  }
  const bendCount = input.bendAllowances.length;
  if (input.straightSegments.length !== bendCount + 1) {
    throw new Error("A linear chain requires exactly one more straight segment than bends");
  }
  if (input.bendAnglesDeg.length !== bendCount) {
    throw new Error("Bend angle count must match bend allowance count");
  }
  if (input.bendDirections && input.bendDirections.length !== bendCount) {
    throw new Error("Bend direction count must match bend allowance count");
  }

  input.straightSegments.forEach((length, index) => {
    if (!isFinitePositive(length)) {
      throw new Error(`Straight segment ${index + 1} must be a positive finite number`);
    }
  });
  input.bendAllowances.forEach((length, index) => {
    if (!isFinitePositive(length)) {
      throw new Error(`Bend allowance ${index + 1} must be a positive finite number`);
    }
  });
  input.bendAnglesDeg.forEach((angle, index) => {
    if (!Number.isFinite(angle) || angle <= 0 || angle > 180) {
      throw new Error(`Bend angle ${index + 1} must be greater than 0 and no more than 180 degrees`);
    }
  });

  const directions = input.bendDirections ?? [];
  return input.bendAllowances.map((_, index) => {
    const direction = directions[index] ?? "unspecified";
    if (direction !== "up" && direction !== "down" && direction !== "unspecified") {
      throw new Error(`Bend direction ${index + 1} is invalid`);
    }
    return direction;
  });
}

/**
 * Creates the flat, collinear developed reference path.
 * Bend allowances are explicit intervals on the path; bend orientation is metadata.
 */
export function buildDevelopedGeometry(input: GeometryBuildInput): GeometryDocument {
  const directions = assertInput(input);
  const segments: LineSegment[] = [];
  const bendStations: BendStation[] = [];
  let x = 0;

  input.straightSegments.forEach((length, index) => {
    const start: Point2D = { x, y: 0 };
    x += length;
    const end: Point2D = { x, y: 0 };
    segments.push({
      id: `straight-${index + 1}`,
      kind: "line",
      role: "straight",
      sourceIndex: index,
      start,
      end,
      length
    });

    if (index < input.bendAllowances.length) {
      const bendAllowance = input.bendAllowances[index];
      const zoneStart = x;
      x += bendAllowance;
      const zoneEnd = x;
      const bendIndex = index;
      segments.push({
        id: `bend-allowance-${bendIndex + 1}`,
        kind: "line",
        role: "bend-allowance",
        sourceIndex: bendIndex,
        start: { x: zoneStart, y: 0 },
        end: { x: zoneEnd, y: 0 },
        length: bendAllowance
      });
      bendStations.push({
        id: `bend-station-${bendIndex + 1}`,
        kind: "bend-station" as const,
        bendIndex,
        zoneStart,
        zoneEnd,
        station: (zoneStart + zoneEnd) / 2,
        bendAllowance,
        angleDeg: input.bendAnglesDeg[bendIndex],
        direction: directions[bendIndex]
      });
    }
  });

  const document: GeometryDocument = {
    schemaVersion: 1,
    id: input.documentId ?? "geometry-v1",
    unit: "mm",
    developedPath: {
      id: "developed-path",
      kind: "developed-path",
      unit: "mm",
      segments,
      totalLength: x,
      closed: false
    },
    bendStations,
    source: {
      calculationMode: "tangent-to-tangent",
      straightSegments: [...input.straightSegments],
      bendAllowances: [...input.bendAllowances],
      bendAnglesDeg: [...input.bendAnglesDeg],
      bendDirections: [...directions]
    }
  };

  const validation = validateGeometryDocument(document);
  if (!validation.valid) {
    throw new Error(`Generated geometry failed validation: ${validation.errors.join("; ")}`);
  }
  return document;
}

/** Exposed for callers that need to validate imported or edited geometry. */
export function validateDevelopedGeometry(document: GeometryDocument): GeometryValidationResult {
  return validateGeometryDocument(document);
}

export { GEOMETRY_TOLERANCE };
