import { validatePartContourSet } from "./contours";
import type { PartContourSet } from "./contours";
import { buildCuttingGeometry, validateCuttingGeometry } from "./cutting";
import type { CuttingGeometry } from "./cutting";
import type { Point2D, BendDirection } from "./types";

export interface DrawingBendLine {
  id: string;
  kind: "bend-line";
  start: Point2D;
  end: Point2D;
  angleDeg?: number;
  direction: BendDirection;
  source: { type: "manual"; id: string };
}

export interface DrawingDimension {
  id: string;
  kind: "dimension";
  start: Point2D;
  end: Point2D;
  offset: number;
  label: string;
}

export interface DrawingNote {
  id: string;
  kind: "note";
  position: Point2D;
  text: string;
}

export type DrawingEntity = DrawingBendLine | DrawingDimension | DrawingNote;

/**
 * Canonical mm-based document. Cutting geometry is embedded as a distinct,
 * validated payload; drawing entities are never part of the cutting payload.
 */
export interface DrawingDocument {
  schemaVersion: 1;
  id: string;
  unit: "mm";
  contourSet: PartContourSet;
  cuttingGeometry: CuttingGeometry;
  drawingEntities: DrawingEntity[];
}

export interface DrawingDocumentValidationResult {
  valid: boolean;
  errors: string[];
}

const finitePoint = (point: Point2D): boolean =>
  !!point && typeof point === "object" &&
  Number.isFinite(point.x) && Number.isFinite(point.y);

function validLine(start: Point2D, end: Point2D): boolean {
  return finitePoint(start) && finitePoint(end) &&
    (start.x !== end.x || start.y !== end.y);
}

export function buildDrawingDocument(
  contourSet: PartContourSet,
  drawingEntities: DrawingEntity[] = [],
  documentId = "drawing-document-v1"
): DrawingDocument {
  const document: DrawingDocument = {
    schemaVersion: 1,
    id: documentId,
    unit: "mm",
    contourSet: {
      ...contourSet,
      contours: contourSet.contours.map(contour => ({
        ...contour,
        vertices: contour.vertices.map(point => ({ ...point }))
      }))
    },
    cuttingGeometry: buildCuttingGeometry(contourSet, `${documentId}:cutting`),
    drawingEntities: drawingEntities.map(entity => {
      if (entity.kind === "note") return { ...entity, position: { ...entity.position } };
      return { ...entity, start: { ...entity.start }, end: { ...entity.end },
        ...(entity.kind === "bend-line" ? { source: { ...entity.source } } : {}) };
    })
  };
  const result = validateDrawingDocument(document);
  if (!result.valid) {
    throw new Error(`Generated drawing document failed validation: ${result.errors.join("; ")}`);
  }
  return document;
}

/** Defensive validator for imported or persisted runtime data. */
export function validateDrawingDocument(
  document: DrawingDocument
): DrawingDocumentValidationResult {
  const errors: string[] = [];
  if (!document || typeof document !== "object" || Array.isArray(document)) {
    return { valid: false, errors: ["Drawing document must be an object"] };
  }
  if (document.schemaVersion !== 1) errors.push("Unsupported drawing document schema version");
  if (document.unit !== "mm") errors.push("Drawing document unit must be mm");
  if (typeof document.id !== "string" || !document.id.trim()) errors.push("Drawing document ID is required");
  if (!document.contourSet || !document.cuttingGeometry) {
    return { valid: false, errors: [...errors, "Contour set and cutting geometry are required"] };
  }
  const contourResult = validatePartContourSet(document.contourSet);
  if (!contourResult.valid) errors.push(...contourResult.errors.map(error => `Contour set: ${error}`));
  const cuttingResult = validateCuttingGeometry(document.cuttingGeometry, document.contourSet);
  if (!cuttingResult.valid) errors.push(...cuttingResult.errors.map(error => `Cutting geometry: ${error}`));
  if (document.cuttingGeometry.id !== `${document.id}:cutting`) {
    errors.push("Cutting geometry ID must be derived from the document ID");
  }
  if (!Array.isArray(document.drawingEntities)) {
    return { valid: false, errors: [...errors, "Drawing entities must be an array"] };
  }

  const ids = [document.id, document.contourSet.id, document.cuttingGeometry.id,
    ...document.contourSet.contours.map(contour => contour.id)];
  document.drawingEntities.forEach((entity, index) => {
    if (!entity || typeof entity !== "object" || Array.isArray(entity)) {
      errors.push(`Drawing entity ${index + 1} must be an object`);
      return;
    }
    if (typeof entity.id !== "string" || !entity.id.trim()) errors.push(`Drawing entity ${index + 1} ID is required`);
    else ids.push(entity.id);
    if (entity.kind === "bend-line") {
      if (!validLine(entity.start, entity.end) ||
          (entity.angleDeg !== undefined && (!Number.isFinite(entity.angleDeg) || entity.angleDeg <= 0 || entity.angleDeg > 180)) ||
          !["up", "down", "unspecified"].includes(entity.direction) ||
          entity.source?.type !== "manual" || typeof entity.source.id !== "string" || !entity.source.id.trim()) {
        errors.push(`Bend line ${index + 1} has invalid geometry or provenance`);
      }
    } else if (entity.kind === "dimension") {
      if (!validLine(entity.start, entity.end) || !Number.isFinite(entity.offset) ||
          typeof entity.label !== "string" || !entity.label.trim()) {
        errors.push(`Dimension ${index + 1} has invalid geometry, offset, or label`);
      }
    } else if (entity.kind === "note") {
      if (!finitePoint(entity.position) || typeof entity.text !== "string" || !entity.text.trim()) {
        errors.push(`Note ${index + 1} has invalid position or text`);
      }
    } else {
      errors.push(`Drawing entity ${index + 1} has unsupported kind`);
    }
  });
  if (ids.some(id => typeof id !== "string" || !id.trim()) || new Set(ids).size !== ids.length) {
    errors.push("Drawing document entity IDs must be non-empty and unique");
  }
  return { valid: errors.length === 0, errors };
}
