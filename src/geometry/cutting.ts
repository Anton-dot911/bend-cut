import { validatePartContourSet } from "./contours";
import type { PartContourSet, PolygonContour } from "./contours";
import type { Point2D } from "./types";

export interface CuttingContourPath {
  id: string;
  role: "outer" | "inner";
  closed: true;
  vertices: Point2D[];
}

export interface CuttingGeometry {
  schemaVersion: 1;
  id: string;
  unit: "mm";
  sourceContourSetId: string;
  layers: {
    CUT_OUTER: CuttingContourPath;
    CUT_INNER: CuttingContourPath[];
  };
}

export interface CuttingGeometryValidationResult {
  valid: boolean;
  errors: string[];
}

function toCuttingPath(contour: PolygonContour): CuttingContourPath {
  return {
    id: contour.id,
    role: contour.role,
    closed: true,
    vertices: contour.vertices.map(({ x, y }) => ({ x, y }))
  };
}

/**
 * Converts a validated part contour set into cutting-only vector paths.
 * No bend, annotation, dimension, or construction entities are generated.
 */
export function buildCuttingGeometry(
  source: PartContourSet,
  cuttingGeometryId = "cutting-geometry-v1"
): CuttingGeometry {
  const sourceValidation = validatePartContourSet(source);
  if (!sourceValidation.valid) {
    throw new Error(`Source contour set is invalid: ${sourceValidation.errors.join("; ")}`);
  }
  const outer = source.contours.find((contour) => contour.role === "outer");
  if (!outer) throw new Error("Source contour set has no outer contour");

  const result: CuttingGeometry = {
    schemaVersion: 1,
    id: cuttingGeometryId,
    unit: "mm",
    sourceContourSetId: source.id,
    layers: {
      CUT_OUTER: toCuttingPath(outer),
      CUT_INNER: source.contours
        .filter((contour) => contour.role === "inner")
        .map(toCuttingPath)
    }
  };
  const validation = validateCuttingGeometry(result, source);
  if (!validation.valid) {
    throw new Error(`Generated cutting geometry failed validation: ${validation.errors.join("; ")}`);
  }
  return result;
}

/** Validates cutting-layer semantics and, when supplied, exact source correspondence. */
export function validateCuttingGeometry(
  geometry: CuttingGeometry,
  source?: PartContourSet
): CuttingGeometryValidationResult {
  const errors: string[] = [];
  if (geometry.schemaVersion !== 1) errors.push("Unsupported cutting geometry schema version");
  if (geometry.unit !== "mm") errors.push("Unsupported cutting geometry unit");
  if (!geometry.id.trim() || !geometry.sourceContourSetId.trim()) {
    errors.push("Cutting geometry and source IDs are required");
  }

  const outer = geometry.layers?.CUT_OUTER;
  const inner = geometry.layers?.CUT_INNER ?? [];
  if (!outer) {
    errors.push("CUT_OUTER layer must contain exactly one outer path");
  } else {
    if (outer.role !== "outer" || outer.closed !== true || !outer.id.trim()) {
      errors.push("CUT_OUTER path has invalid role, closure, or ID");
    }
    if (outer.vertices.length < 3 ||
        outer.vertices.some((point) => !Number.isFinite(point.x) || !Number.isFinite(point.y))) {
      errors.push("CUT_OUTER path must contain at least three finite vertices");
    }
  }

  const ids = [geometry.id, geometry.sourceContourSetId];
  if (outer) ids.push(outer.id);
  inner.forEach((path, index) => {
    ids.push(path.id);
    if (path.role !== "inner" || path.closed !== true || !path.id.trim()) {
      errors.push(`CUT_INNER path ${index + 1} has invalid role, closure, or ID`);
    }
    if (path.vertices.length < 3 ||
        path.vertices.some((point) => !Number.isFinite(point.x) || !Number.isFinite(point.y))) {
      errors.push(`CUT_INNER path ${index + 1} must contain at least three finite vertices`);
    }
  });
  if (new Set(ids).size !== ids.length) errors.push("Cutting geometry entity IDs must be non-empty and unique");

  if (source) {
    const sourceValidation = validatePartContourSet(source);
    if (!sourceValidation.valid) errors.push("Supplied source contour set is invalid");
    if (geometry.sourceContourSetId !== source.id) errors.push("Cutting geometry source ID does not match");
    const sourceOuter = source.contours.find((contour) => contour.role === "outer");
    const sourceInner = source.contours.filter((contour) => contour.role === "inner");
    if (sourceOuter && outer && !samePath(outer, sourceOuter)) {
      errors.push("CUT_OUTER path does not match source outer contour");
    }
    if (inner.length !== sourceInner.length) errors.push("CUT_INNER count does not match source inner contours");
    inner.forEach((path, index) => {
      if (sourceInner[index] && !samePath(path, sourceInner[index])) {
        errors.push(`CUT_INNER path ${index + 1} does not match source inner contour`);
      }
    });
  }
  return { valid: errors.length === 0, errors };
}

function samePath(path: CuttingContourPath, source: PolygonContour): boolean {
  return path.id === source.id && path.role === source.role && path.closed === true &&
    path.vertices.length === source.vertices.length &&
    path.vertices.every((point, index) =>
      point.x === source.vertices[index].x && point.y === source.vertices[index].y
    );
}
