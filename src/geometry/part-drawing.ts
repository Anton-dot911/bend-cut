import { validatePolygonContour, validatePartContourSet } from "./contours";
import type { PartContourSet, PolygonContour } from "./contours";
import { validateCuttingGeometry } from "./cutting";
import type { CuttingGeometry } from "./cutting";
import type { Point2D, BendDirection } from "./types";

export interface BendAxisFeature {
  id: string;
  kind: "bend-axis";
  start: Point2D;
  end: Point2D;
  angleDeg: number;
  direction: BendDirection;
  /** Explicit provenance; coordinates are supplied, never inferred from the perimeter. */
  source: {
    type: "manual" | "process";
    id: string;
  };
}

export interface PartDrawing {
  schemaVersion: 1;
  id: string;
  unit: "mm";
  sourceContourSetId: string;
  sourceCuttingGeometryId: string;
  layers: {
    CUT_OUTER: CuttingGeometry["layers"]["CUT_OUTER"];
    CUT_INNER: CuttingGeometry["layers"]["CUT_INNER"];
    BEND_AXIS: BendAxisFeature[];
  };
}

export interface PartDrawingValidationResult {
  valid: boolean;
  errors: string[];
}

/** Composes cutting paths and independently supplied bend-axis features. */
export function buildPartDrawing(
  contours: PartContourSet,
  cutting: CuttingGeometry,
  bendAxes: BendAxisFeature[],
  drawingId = "part-drawing-v1"
): PartDrawing {
  const result: PartDrawing = {
    schemaVersion: 1,
    id: drawingId,
    unit: "mm",
    sourceContourSetId: contours.id,
    sourceCuttingGeometryId: cutting.id,
    layers: {
      CUT_OUTER: {
        ...cutting.layers.CUT_OUTER,
        vertices: cutting.layers.CUT_OUTER.vertices.map(point => ({ ...point }))
      },
      CUT_INNER: cutting.layers.CUT_INNER.map(path => ({
        ...path,
        vertices: path.vertices.map(point => ({ ...point }))
      })),
      BEND_AXIS: bendAxes.map(axis => ({
        ...axis,
        start: { ...axis.start },
        end: { ...axis.end },
        source: { ...axis.source }
      }))
    }
  };
  const validation = validatePartDrawing(result, contours, cutting);
  if (!validation.valid) {
    throw new Error(`Generated part drawing failed validation: ${validation.errors.join("; ")}`);
  }
  return result;
}

/**
 * Validates the complete structure without throwing for malformed runtime data.
 * Optional source models enable exact provenance/correspondence checks.
 */
export function validatePartDrawing(
  drawing: PartDrawing,
  contours?: PartContourSet,
  cutting?: CuttingGeometry
): PartDrawingValidationResult {
  const errors: string[] = [];
  if (!drawing || typeof drawing !== "object") {
    return { valid: false, errors: ["Part drawing must be an object"] };
  }
  if (drawing.schemaVersion !== 1) errors.push("Unsupported part drawing schema version");
  if (drawing.unit !== "mm") errors.push("Unsupported part drawing unit");
  if (typeof drawing.id !== "string" || !drawing.id.trim()) errors.push("Drawing ID is required");
  if (typeof drawing.sourceContourSetId !== "string" || !drawing.sourceContourSetId.trim()) {
    errors.push("Source contour-set ID is required");
  }
  if (typeof drawing.sourceCuttingGeometryId !== "string" || !drawing.sourceCuttingGeometryId.trim()) {
    errors.push("Source cutting-geometry ID is required");
  }
  if (!drawing.layers || typeof drawing.layers !== "object") {
    return { valid: false, errors: [...errors, "Drawing layers are required"] };
  }

  const outer = drawing.layers.CUT_OUTER;
  const inner = drawing.layers.CUT_INNER;
  const axes = drawing.layers.BEND_AXIS;
  if (!outer || !Array.isArray(inner) || !Array.isArray(axes)) {
    return { valid: false, errors: [...errors, "CUT_OUTER, CUT_INNER, and BEND_AXIS layers are required"] };
  }

  const ids = [drawing.id, drawing.sourceContourSetId, drawing.sourceCuttingGeometryId];
  const validatePath = (
    path: CuttingGeometry["layers"]["CUT_OUTER"],
    role: "outer" | "inner",
    label: string
  ) => {
    if (!path || typeof path !== "object") {
      errors.push(`${label} path is required`);
      return;
    }
    ids.push(typeof path.id === "string" ? path.id : "");
    if (path.role !== role || path.closed !== true) errors.push(`${label} path has invalid role or closure`);
    if (!Array.isArray(path.vertices)) {
      errors.push(`${label}: vertices must be an array`);
      return;
    }
    const topology: PolygonContour = { id: path.id, role, vertices: path.vertices };
    const result = validatePolygonContour(topology);
    errors.push(...result.errors.map(error => `${label}: ${error}`));
  };
  validatePath(outer, "outer", "CUT_OUTER");
  inner.forEach((path, index) => validatePath(path, "inner", `CUT_INNER path ${index + 1}`));

  for (const [index, axis] of axes.entries()) {
    if (!axis || typeof axis !== "object") {
      errors.push(`BEND_AXIS feature ${index + 1} is invalid`);
      continue;
    }
    ids.push(typeof axis.id === "string" ? axis.id : "");
    if (typeof axis.id !== "string" || !axis.id.trim() || axis.kind !== "bend-axis" ||
        !axis.source || typeof axis.source.id !== "string" || !axis.source.id.trim() ||
        !["manual", "process"].includes(axis.source.type)) {
      errors.push(`Bend axis ${index + 1} has invalid identity or provenance`);
    }
    const coordinates = [axis.start?.x, axis.start?.y, axis.end?.x, axis.end?.y, axis.angleDeg];
    if (!coordinates.every(value => typeof value === "number" && Number.isFinite(value)) ||
        (axis.start?.x === axis.end?.x && axis.start?.y === axis.end?.y) ||
        axis.angleDeg <= 0 || axis.angleDeg > 180) {
      errors.push(`Bend axis ${index + 1} has invalid geometry or angle`);
    }
    if (!["up", "down", "unspecified"].includes(axis.direction)) {
      errors.push(`Bend axis ${index + 1} has invalid direction`);
    }
  }
  if (ids.some(id => typeof id !== "string" || !id.trim()) || new Set(ids).size !== ids.length) {
    errors.push("Part drawing entity IDs must be non-empty and unique");
  }

  if (contours) {
    if (!validatePartContourSet(contours).valid) errors.push("Supplied contour set is invalid");
    if (drawing.sourceContourSetId !== contours.id) errors.push("Drawing source contour-set ID does not match");
  }
  if (cutting) {
    if (drawing.sourceCuttingGeometryId !== cutting.id) errors.push("Drawing source cutting-geometry ID does not match");
    if (!validateCuttingGeometry(cutting, contours).valid) {
      errors.push("Supplied cutting geometry is invalid or does not match contours");
    }
    const sourceLayers = cutting && typeof cutting === "object" ? cutting.layers : undefined;
    const sourceOuter = sourceLayers?.CUT_OUTER;
    const sourceInner = sourceLayers?.CUT_INNER;
    if (!sourceOuter || !Array.isArray(sourceInner) ||
        outer?.id !== sourceOuter.id ||
        JSON.stringify(outer?.vertices) !== JSON.stringify(sourceOuter.vertices) ||
        inner.length !== sourceInner.length ||
        inner.some((path, index) =>
          path?.id !== sourceInner[index]?.id ||
          JSON.stringify(path?.vertices) !== JSON.stringify(sourceInner[index]?.vertices))) {
      errors.push("Drawing cutting layers do not match supplied cutting geometry");
    }
  }
  return { valid: errors.length === 0, errors };
}
