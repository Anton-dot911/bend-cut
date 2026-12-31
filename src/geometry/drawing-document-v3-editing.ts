import {
  buildDrawingDocumentV3,
  getDerivedGeometryStatus,
  validateDrawingDocument
} from "./document";
import type { DrawingDocumentV3 } from "./document";
import { replaceAnalyticContourSegments } from "./analytic-contour-editing";
import type { AnalyticContourSegment } from "./analytic-contours";

export interface DrawingDocumentV3EditResult {
  valid: boolean;
  document?: DrawingDocumentV3;
  derivedGeometryStatus?: "VALID" | "STALE";
  errors: string[];
}

/**
 * Applies an analytic contour edit to an immutable V3 document candidate.
 * The existing cutting projection is deliberately retained, so a real source
 * change remains STALE until the caller explicitly recomputes it.
 * Nothing is persisted by this operation.
 */
export function replaceDrawingDocumentV3ContourSegments(
  source: DrawingDocumentV3,
  contourId: string,
  segments: AnalyticContourSegment[]
): DrawingDocumentV3EditResult {
  if (!source || source.schemaVersion !== 3) {
    return { valid: false, errors: ["Contour editing requires a DrawingDocument V3 source"] };
  }

  const sourceStatus = getDerivedGeometryStatus(source);
  if (sourceStatus.status === "INVALID") {
    return { valid: false, errors: sourceStatus.errors };
  }

  const edit = replaceAnalyticContourSegments(source.analyticContourSet, contourId, segments);
  if (!edit.valid || !edit.contourSet) {
    return { valid: false, errors: edit.errors };
  }

  // Build a fully recomputed temporary candidate to validate the edited source,
  // circles, document metadata, and drawing-only entities as one coherent V3.
  let validatedCandidate: DrawingDocumentV3;
  try {
    validatedCandidate = buildDrawingDocumentV3(
      edit.contourSet,
      source.circularHoles,
      source.drawingEntities,
      source.id
    );
  } catch (cause) {
    return {
      valid: false,
      errors: [cause instanceof Error ? cause.message : "Edited V3 document failed validation"]
    };
  }

  // Keep the old derived payload. The returned document is intentionally
  // unsaveable when the source geometry has changed.
  const candidate: DrawingDocumentV3 = {
    ...structuredClone(source),
    analyticContourSet: structuredClone(validatedCandidate.analyticContourSet)
  };
  const status = getDerivedGeometryStatus(candidate);
  if (status.status === "INVALID") {
    return { valid: false, errors: status.errors };
  }
  return {
    valid: true,
    document: candidate,
    derivedGeometryStatus: status.status,
    errors: []
  };
}

/**
 * Explicitly rebuilds the V3 cutting projection from current source geometry.
 * The input is never mutated and the returned document is fully validated.
 * This function does not persist the result; repository.save remains the
 * separate, strict persistence boundary.
 */
export function recomputeDrawingDocumentV3(
  source: DrawingDocumentV3
): DrawingDocumentV3EditResult {
  if (!source || source.schemaVersion !== 3) {
    return { valid: false, errors: ["Derived-geometry recompute requires a DrawingDocument V3 source"] };
  }

  const status = getDerivedGeometryStatus(source);
  if (status.status === "INVALID") {
    return { valid: false, errors: status.errors };
  }

  try {
    const candidate = buildDrawingDocumentV3(
      source.analyticContourSet,
      source.circularHoles,
      source.drawingEntities,
      source.id
    );
    const validation = validateDrawingDocument(candidate);
    if (!validation.valid) {
      return { valid: false, errors: validation.errors };
    }
    const recomputedStatus = getDerivedGeometryStatus(candidate);
    if (recomputedStatus.status !== "VALID") {
      return {
        valid: false,
        errors: recomputedStatus.errors.length
          ? recomputedStatus.errors
          : ["Recomputed V3 document did not reach VALID derived-geometry status"]
      };
    }
    return {
      valid: true,
      document: candidate,
      derivedGeometryStatus: "VALID",
      errors: []
    };
  } catch (cause) {
    return {
      valid: false,
      errors: [cause instanceof Error ? cause.message : "V3 derived geometry recompute failed"]
    };
  }
}
