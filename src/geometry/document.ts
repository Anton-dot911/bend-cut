import { validatePartContourSet } from "./contours";
import type { PartContourSet } from "./contours";
import { buildCuttingGeometry, buildCuttingGeometryV2, validateCuttingGeometry, validateCuttingGeometryV2 } from "./cutting";
import type { CuttingGeometry, CuttingGeometryV2 } from "./cutting";
import type { CircularHole } from "./curves";
import { validateCircularHolesAgainstPart } from "./curves";
import type { Point2D, BendDirection } from "./types";
import { validateAnalyticContourSet, analyticSegmentStart, analyticSegmentEnd, analyticArcSweepDegrees } from "./analytic-contours";
import type { AnalyticContourSet, AnalyticContourSegment, AnalyticArcSegment } from "./analytic-contours";
import { validateAnalyticContourTopology, classifyPointInAnalyticContour } from "./analytic-contour-topology";
import { buildAnalyticCuttingGeometryV1, validateAnalyticCuttingGeometryV1 } from "./analytic-cutting";
import type { AnalyticCuttingGeometryV1 } from "./analytic-cutting";

export interface DrawingBendLine {
  id: string; kind: "bend-line"; start: Point2D; end: Point2D;
  angleDeg?: number; direction: BendDirection; source: { type: "manual"; id: string };
}
export interface DrawingDimension {
  id: string; kind: "dimension"; start: Point2D; end: Point2D; offset: number; label: string;
}
export interface DrawingNote { id: string; kind: "note"; position: Point2D; text: string }
export type DrawingEntity = DrawingBendLine | DrawingDimension | DrawingNote;

interface DrawingDocumentBase {
  id: string;
  unit: "mm";
  contourSet: PartContourSet;
  drawingEntities: DrawingEntity[];
}
export interface DrawingDocumentV1 extends DrawingDocumentBase {
  schemaVersion: 1;
  cuttingGeometry: CuttingGeometry;
}
export interface DrawingDocumentV2 extends DrawingDocumentBase {
  schemaVersion: 2;
  /** Exact source circular holes; centers and radii are in mm. */
  circularHoles: CircularHole[];
  cuttingGeometry: CuttingGeometryV2;
}
export interface DrawingDocumentV3 {
  schemaVersion: 3;
  id: string;
  unit: "mm";
  analyticContourSet: AnalyticContourSet;
  circularHoles: CircularHole[];
  cuttingGeometry: AnalyticCuttingGeometryV1;
  drawingEntities: DrawingEntity[];
}
export type DrawingDocument = DrawingDocumentV1 | DrawingDocumentV2 | DrawingDocumentV3;

export interface DrawingDocumentValidationResult { valid: boolean; errors: string[] }
export type DerivedGeometryStatus = "VALID" | "STALE" | "INVALID";
export interface DerivedGeometryStatusResult {
  status: DerivedGeometryStatus;
  errors: string[];
}
const finitePoint = (point: Point2D): boolean =>
  !!point && typeof point === "object" && Number.isFinite(point.x) && Number.isFinite(point.y);
function validLine(start: Point2D, end: Point2D): boolean {
  return finitePoint(start) && finitePoint(end) && (start.x !== end.x || start.y !== end.y);
}
function cloneEntities(entities: DrawingEntity[]): DrawingEntity[] {
  return entities.map(entity => {
    if (entity.kind === "note") return { ...entity, position: { ...entity.position } };
    return { ...entity, start: { ...entity.start }, end: { ...entity.end },
      ...(entity.kind === "bend-line" ? { source: { ...entity.source } } : {}) };
  });
}
function cloneContours(contourSet: PartContourSet): PartContourSet {
  return { ...contourSet, contours: contourSet.contours.map(contour => ({
    ...contour, vertices: contour.vertices.map(point => ({ ...point }))
  })) };
}

/** Canonical V1 polygon-only document builder; existing records remain unchanged. */
export function buildDrawingDocument(
  contourSet: PartContourSet,
  drawingEntities: DrawingEntity[] = [],
  documentId = "drawing-document-v1"
): DrawingDocumentV1 {
  const document: DrawingDocumentV1 = {
    schemaVersion: 1, id: documentId, unit: "mm",
    contourSet: cloneContours(contourSet),
    cuttingGeometry: buildCuttingGeometry(contourSet, `${documentId}:cutting`),
    drawingEntities: cloneEntities(drawingEntities)
  };
  const result = validateDrawingDocument(document);
  if (!result.valid) throw new Error(`Generated drawing document failed validation: ${result.errors.join("; ")}`);
  return document;
}

/** V2 adds exact circular through-holes without changing the V1 polygon schema. */
export function buildDrawingDocumentV2(
  contourSet: PartContourSet,
  circularHoles: CircularHole[],
  drawingEntities: DrawingEntity[] = [],
  documentId = "drawing-document-v2"
): DrawingDocumentV2 {
  const base = buildDrawingDocument(contourSet, drawingEntities, documentId);
  const document: DrawingDocumentV2 = {
    ...base,
    schemaVersion: 2,
    circularHoles: circularHoles.map(hole => ({
      ...hole, center: { ...hole.center }
    })),
    cuttingGeometry: buildCuttingGeometryV2(contourSet, circularHoles, `${documentId}:cutting`)
  };
  const result = validateDrawingDocument(document);
  if (!result.valid) throw new Error(`Generated V2 drawing document failed validation: ${result.errors.join("; ")}`);
  return document;
}


/** V3 stores analytic LINE/ARC source contours and exact circular holes without polygon conversion. */
export function buildDrawingDocumentV3(
  analyticContourSet: AnalyticContourSet,
  circularHoles: CircularHole[] = [],
  drawingEntities: DrawingEntity[] = [],
  documentId = "drawing-document-v3"
): DrawingDocumentV3 {
  const document: DrawingDocumentV3 = {
    schemaVersion: 3, id: documentId, unit: "mm",
    analyticContourSet: structuredClone(analyticContourSet),
    circularHoles: circularHoles.map(hole => ({ ...hole, center: { ...hole.center } })),
    cuttingGeometry: buildAnalyticCuttingGeometryV1(analyticContourSet, circularHoles, `${documentId}:cutting`),
    drawingEntities: cloneEntities(drawingEntities)
  };
  const result = validateDrawingDocument(document);
  if (!result.valid) throw new Error(`Generated V3 drawing document failed validation: ${result.errors.join("; ")}`);
  return document;
}

function distance(a: Point2D, b: Point2D): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
function angleOnArc(angle: number, arc: AnalyticArcSegment): boolean {
  const norm = (value: number) => ((value % 360) + 360) % 360;
  const travelled = arc.direction === "ccw"
    ? norm(angle - arc.startAngleDeg) : norm(arc.startAngleDeg - angle);
  return travelled <= analyticArcSweepDegrees(arc) + 1e-10;
}
function distanceToAnalyticSegment(point: Point2D, segment: AnalyticContourSegment): number {
  if (segment.kind === "line") {
    const dx = segment.end.x - segment.start.x, dy = segment.end.y - segment.start.y;
    const length2 = dx * dx + dy * dy;
    const t = Math.max(0, Math.min(1, ((point.x-segment.start.x)*dx+(point.y-segment.start.y)*dy)/length2));
    return distance(point, { x: segment.start.x+t*dx, y: segment.start.y+t*dy });
  }
  const arc = segment;
  const angle = Math.atan2(point.y-arc.center.y, point.x-arc.center.x) * 180 / Math.PI;
  if (angleOnArc(angle, arc)) return Math.abs(distance(point, arc.center)-arc.radius);
  return Math.min(distance(point, analyticSegmentStart(arc)), distance(point, analyticSegmentEnd(arc)));
}
function validateCircularHolesAgainstAnalyticPart(
  set: AnalyticContourSet, holes: CircularHole[]
): string[] {
  const errors: string[] = [];
  if (!Array.isArray(holes)) return ["Circular holes must be an array"];
  const outer = set.contours.find(contour => contour.role === "outer");
  const inners = set.contours.filter(contour => contour.role === "inner");
  if (!outer) return ["An analytic outer contour is required"];
  const ids = holes.map(hole => hole?.id);
  holes.forEach((hole, index) => {
    if (!hole || typeof hole !== "object" || hole.kind !== "circle-hole" ||
        typeof hole.id !== "string" || !hole.id.trim() ||
        !finitePoint(hole.center) || !Number.isFinite(hole.radius) || hole.radius <= 0) {
      errors.push(`Circular hole ${index + 1} has invalid geometry or ID`);
      return;
    }
    if (classifyPointInAnalyticContour(hole.center, outer) !== "inside" ||
        outer.segments.some(segment => distanceToAnalyticSegment(hole.center, segment) <= hole.radius + 1e-9)) {
      errors.push(`Circular hole ${index + 1} must lie strictly inside the analytic outer contour without touching it`);
    }
    inners.forEach((opening, openingIndex) => {
      if (classifyPointInAnalyticContour(hole.center, opening) !== "outside" ||
          opening.segments.some(segment => distanceToAnalyticSegment(hole.center, segment) <= hole.radius + 1e-9)) {
        errors.push(`Circular hole ${index + 1} overlaps or touches analytic opening ${openingIndex + 1}`);
      }
    });
  });
  for (let i=0;i<holes.length;i++) for (let j=i+1;j<holes.length;j++) {
    const a=holes[i], b=holes[j];
    if (a && b && finitePoint(a.center) && finitePoint(b.center) &&
        Number.isFinite(a.radius) && Number.isFinite(b.radius) &&
        distance(a.center,b.center) <= a.radius+b.radius+1e-9) {
      errors.push(`Circular holes ${i+1} and ${j+1} overlap or touch`);
    }
  }
  if (ids.some(id => typeof id !== "string" || !id.trim()) || new Set(ids).size !== ids.length) {
    errors.push("Circular-hole IDs must be non-empty and unique");
  }
  return errors;
}

/** Defensive validator for imported or persisted runtime data. */
export function validateDrawingDocument(document: DrawingDocument): DrawingDocumentValidationResult {
  const errors: string[] = [];
  if (!document || typeof document !== "object" || Array.isArray(document)) {
    return { valid: false, errors: ["Drawing document must be an object"] };
  }
  if (document.schemaVersion !== 1 && document.schemaVersion !== 2 && document.schemaVersion !== 3) {
    return { valid: false, errors: ["Unsupported drawing document schema version"] };
  }
  if (document.unit !== "mm") errors.push("Drawing document unit must be mm");
  if (typeof document.id !== "string" || !document.id.trim()) errors.push("Drawing document ID is required");

  if (document.schemaVersion === 3) {
    const v3 = document as DrawingDocumentV3;
    if (!v3.analyticContourSet || typeof v3.analyticContourSet !== "object" ||
        !Array.isArray(v3.analyticContourSet.contours)) {
      return { valid: false, errors: [...errors, "V3 analytic contour set is required and must contain a contour array"] };
    }
    const sourceResult = validateAnalyticContourSet(v3.analyticContourSet);
    if (!sourceResult.valid) errors.push(...sourceResult.errors.map(error => `Analytic contour set: ${error}`));
    const topologyResult = sourceResult.valid
      ? validateAnalyticContourTopology(v3.analyticContourSet)
      : { valid: false, errors: ["Topology check skipped because source contours are invalid"] };
    if (!topologyResult.valid && sourceResult.valid) {
      errors.push(...topologyResult.errors.map(error => `Analytic topology: ${error}`));
    }
    if (!Array.isArray(v3.circularHoles)) errors.push("V3 circularHoles must be an array");
    const safeHoles = Array.isArray(v3.circularHoles) ? v3.circularHoles : [];
    if (sourceResult.valid && topologyResult.valid) {
      errors.push(...validateCircularHolesAgainstAnalyticPart(v3.analyticContourSet, safeHoles)
        .map(error => `Circular holes: ${error}`));
    }
    if (!v3.cuttingGeometry || typeof v3.cuttingGeometry !== "object") {
      errors.push("V3 analytic cutting geometry is required");
    } else {
      if (sourceResult.valid && topologyResult.valid) {
        const cuttingResult = validateAnalyticCuttingGeometryV1(v3.cuttingGeometry, v3.analyticContourSet, safeHoles);
        if (!cuttingResult.valid) errors.push(...cuttingResult.errors.map(error => `Analytic cutting geometry: ${error}`));
      }
      if (v3.cuttingGeometry.id !== `${v3.id}:cutting`) errors.push("Cutting geometry ID must be derived from the document ID");
    }
    if (!Array.isArray(v3.drawingEntities)) {
      return { valid: false, errors: [...errors, "Drawing entities must be an array"] };
    }
    const ids: unknown[] = [v3.id, v3.analyticContourSet.id, v3.cuttingGeometry?.id];
    v3.analyticContourSet.contours.forEach(contour => {
      if (contour && typeof contour === "object") {
        ids.push(contour.id);
        if (Array.isArray(contour.segments)) contour.segments.forEach(segment => ids.push(segment?.id));
      }
    });
    safeHoles.forEach(hole => ids.push(hole?.id));
    validateDrawingEntities(v3.drawingEntities, ids, errors);
    return { valid: errors.length === 0, errors };
  }

  const legacy = document as DrawingDocumentV1 | DrawingDocumentV2;
  if (!legacy.contourSet || !legacy.cuttingGeometry) {
    return { valid: false, errors: [...errors, "Contour set and cutting geometry are required"] };
  }
  const contourResult = validatePartContourSet(legacy.contourSet);
  if (!contourResult.valid) errors.push(...contourResult.errors.map(error => `Contour set: ${error}`));

  if (legacy.schemaVersion === 1) {
    const cuttingResult = validateCuttingGeometry(legacy.cuttingGeometry as CuttingGeometry, legacy.contourSet);
    if (!cuttingResult.valid) errors.push(...cuttingResult.errors.map(error => `Cutting geometry: ${error}`));
    if (legacy.cuttingGeometry.schemaVersion !== 1) errors.push("V1 document requires V1 cutting geometry");
  } else {
    const holes = (legacy as DrawingDocumentV2).circularHoles;
    if (!Array.isArray(holes)) errors.push("V2 document circularHoles must be an array");
    else {
      const holeResult = validateCircularHolesAgainstPart(legacy.contourSet, holes);
      if (!holeResult.valid) errors.push(...holeResult.errors.map(error => `Circular holes: ${error}`));
    }
    const cuttingResult = validateCuttingGeometryV2(
      legacy.cuttingGeometry as CuttingGeometryV2, legacy.contourSet,
      Array.isArray(holes) ? holes : []
    );
    if (!cuttingResult.valid) errors.push(...cuttingResult.errors.map(error => `Cutting geometry: ${error}`));
  }
  if (legacy.cuttingGeometry.id !== `${legacy.id}:cutting`) {
    errors.push("Cutting geometry ID must be derived from the document ID");
  }
  if (!Array.isArray(legacy.drawingEntities)) {
    return { valid: false, errors: [...errors, "Drawing entities must be an array"] };
  }
  const ids: unknown[] = [legacy.id, legacy.contourSet.id, legacy.cuttingGeometry.id,
    ...legacy.contourSet.contours.map(contour => contour.id)];
  if (legacy.schemaVersion === 2 && Array.isArray((legacy as DrawingDocumentV2).circularHoles)) {
    ids.push(...(legacy as DrawingDocumentV2).circularHoles.map(hole => hole?.id));
  }
  validateDrawingEntities(legacy.drawingEntities, ids, errors);
  return { valid: errors.length === 0, errors };
}

/**
 * Reports whether stored derived cutting geometry still matches the current
 * V3 source geometry. It never repairs or regenerates persisted data.
 * V1/V2 retain their existing validation semantics.
 */
export function getDerivedGeometryStatus(document: DrawingDocument): DerivedGeometryStatusResult {
  const currentValidation = validateDrawingDocument(document);
  if (!currentValidation.valid && document?.schemaVersion !== 3) {
    return { status: "INVALID", errors: currentValidation.errors };
  }
  if (!document || document.schemaVersion !== 3) {
    return { status: currentValidation.valid ? "VALID" : "INVALID", errors: currentValidation.errors };
  }

  const sourceValidation = validateAnalyticContourSet(document.analyticContourSet);
  if (!sourceValidation.valid) {
    return { status: "INVALID", errors: sourceValidation.errors };
  }
  const topologyValidation = validateAnalyticContourTopology(document.analyticContourSet);
  if (!topologyValidation.valid) {
    return { status: "INVALID", errors: topologyValidation.errors };
  }

  let expected: AnalyticCuttingGeometryV1;
  try {
    expected = buildAnalyticCuttingGeometryV1(
      document.analyticContourSet,
      document.circularHoles,
      `${document.id}:cutting`
    );
  } catch (cause) {
    return {
      status: "INVALID",
      errors: [cause instanceof Error ? cause.message : "Source geometry cannot produce valid cutting geometry"]
    };
  }

  const candidate: DrawingDocumentV3 = { ...document, cuttingGeometry: expected };
  const candidateValidation = validateDrawingDocument(candidate);
  if (!candidateValidation.valid) {
    return { status: "INVALID", errors: candidateValidation.errors };
  }
  if (sameValue(document.cuttingGeometry, expected)) {
    return { status: "VALID", errors: [] };
  }
  return {
    status: "STALE",
    errors: currentValidation.errors.length > 0
      ? currentValidation.errors
      : ["Stored cutting geometry differs from the deterministic projection of current source geometry"]
  };
}

function sameValue(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true;
  if (!left || !right || typeof left !== "object" || typeof right !== "object") return false;
  if (Array.isArray(left) || Array.isArray(right)) {
    return Array.isArray(left) && Array.isArray(right) &&
      left.length === right.length && left.every((value, index) => sameValue(value, right[index]));
  }
  const leftRecord = left as Record<string, unknown>;
  const rightRecord = right as Record<string, unknown>;
  const leftKeys = Object.keys(leftRecord).sort();
  const rightKeys = Object.keys(rightRecord).sort();
  return leftKeys.length === rightKeys.length &&
    leftKeys.every((key, index) => key === rightKeys[index] && sameValue(leftRecord[key], rightRecord[key]));
}

function validateDrawingEntities(entities: DrawingEntity[], ids: unknown[], errors: string[]): void {
  entities.forEach((entity, index) => {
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
    } else errors.push(`Drawing entity ${index + 1} has unsupported kind`);
  });
  if (ids.some(id => typeof id !== "string" || !id.trim()) || new Set(ids).size !== ids.length) {
    errors.push("Drawing document entity IDs must be non-empty and unique");
  }
}
