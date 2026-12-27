import { validatePartContourSet } from "./contours";
import type { PartContourSet } from "./contours";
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

/**
 * Composes cutting paths and independently supplied bend-axis features.
 * This function deliberately does not calculate or infer bend coordinates.
 */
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
    layers: {
      CUT_OUTER: cutting.layers.CUT_OUTER,
      CUT_INNER: cutting.layers.CUT_INNER,
      BEND_AXIS: bendAxes.map((axis) => ({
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

export function validatePartDrawing(
  drawing: PartDrawing,
  contours?: PartContourSet,
  cutting?: CuttingGeometry
): PartDrawingValidationResult {
  const errors: string[] = [];
  if (drawing.schemaVersion !== 1) errors.push("Unsupported part drawing schema version");
  if (drawing.unit !== "mm") errors.push("Unsupported part drawing unit");
  if (!drawing.id.trim() || !drawing.sourceContourSetId.trim()) errors.push("Drawing and source IDs are required");

  const axes = drawing.layers?.BEND_AXIS ?? [];
  const ids = [drawing.id, drawing.sourceContourSetId,
    drawing.layers?.CUT_OUTER?.id ?? "",
    ...(drawing.layers?.CUT_INNER ?? []).map(path => path.id)];
  for (const [index, axis] of axes.entries()) {
    ids.push(axis.id);
    if (!axis.id.trim() || axis.kind !== "bend-axis" || !axis.source.id.trim() ||
        !["manual", "process"].includes(axis.source.type)) {
      errors.push(`Bend axis ${index + 1} has invalid identity or provenance`);
    }
    if (![axis.start.x, axis.start.y, axis.end.x, axis.end.y, axis.angleDeg].every(Number.isFinite) ||
        (axis.start.x === axis.end.x && axis.start.y === axis.end.y) ||
        axis.angleDeg <= 0 || axis.angleDeg > 180) {
      errors.push(`Bend axis ${index + 1} has invalid geometry or angle`);
    }
    if (!["up", "down", "unspecified"].includes(axis.direction)) {
      errors.push(`Bend axis ${index + 1} has invalid direction`);
    }
  }
  if (ids.some(id => !id.trim()) || new Set(ids).size !== ids.length) {
    errors.push("Part drawing entity IDs must be non-empty and unique");
  }

  if (contours) {
    if (!validatePartContourSet(contours).valid) errors.push("Supplied contour set is invalid");
    if (drawing.sourceContourSetId !== contours.id) errors.push("Drawing source contour-set ID does not match");
  }
  if (cutting) {
    if (!validateCuttingGeometry(cutting, contours).valid) errors.push("Supplied cutting geometry is invalid or does not match contours");
    if (drawing.layers.CUT_OUTER.id !== cutting.layers.CUT_OUTER.id ||
        JSON.stringify(drawing.layers.CUT_OUTER.vertices) !== JSON.stringify(cutting.layers.CUT_OUTER.vertices) ||
        drawing.layers.CUT_INNER.length !== cutting.layers.CUT_INNER.length ||
        drawing.layers.CUT_INNER.some((path, index) =>
          path.id !== cutting.layers.CUT_INNER[index]?.id ||
          JSON.stringify(path.vertices) !== JSON.stringify(cutting.layers.CUT_INNER[index]?.vertices))) {
      errors.push("Drawing cutting layers do not match supplied cutting geometry");
    }
  }
  return { valid: errors.length === 0, errors };
}
