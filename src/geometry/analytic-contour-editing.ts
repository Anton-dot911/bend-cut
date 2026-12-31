import {
  validateAnalyticContourSet,
  type AnalyticContourSegment,
  type AnalyticContourSet
} from "./analytic-contours";
import { validateAnalyticContourTopology } from "./analytic-contour-topology";

export interface AnalyticContourEditResult {
  valid: boolean;
  contourSet?: AnalyticContourSet;
  errors: string[];
}

/**
 * Returns an immutable candidate with one contour's ordered segment list replaced.
 * The source set is never mutated. The complete candidate must pass both local
 * contour validation and cross-contour topology validation before it is returned.
 */
export function replaceAnalyticContourSegments(
  source: AnalyticContourSet,
  contourId: string,
  segments: AnalyticContourSegment[]
): AnalyticContourEditResult {
  if (!source || typeof source !== "object" || !Array.isArray(source.contours)) {
    return { valid: false, errors: ["Analytic contour set must contain a contour array"] };
  }
  if (typeof contourId !== "string" || !contourId.trim()) {
    return { valid: false, errors: ["A non-empty contour ID is required"] };
  }
  if (!Array.isArray(segments)) {
    return { valid: false, errors: ["Replacement segments must be an array"] };
  }

  const sourceValidation = validateAnalyticContourSet(source);
  if (!sourceValidation.valid) {
    return { valid: false, errors: sourceValidation.errors.map(error => `Source: ${error}`) };
  }
  const matches = source.contours.filter(contour => contour.id === contourId);
  if (matches.length !== 1) {
    return {
      valid: false,
      errors: [matches.length === 0
        ? `Contour "${contourId}" was not found`
        : `Contour ID "${contourId}" is not unique`]
    };
  }

  const candidate = structuredClone(source);
  const target = candidate.contours.find(contour => contour.id === contourId)!;
  target.segments = structuredClone(segments);

  const contourValidation = validateAnalyticContourSet(candidate);
  if (!contourValidation.valid) {
    return { valid: false, errors: contourValidation.errors };
  }
  const topologyValidation = validateAnalyticContourTopology(candidate);
  if (!topologyValidation.valid) {
    return { valid: false, errors: topologyValidation.errors };
  }
  return { valid: true, contourSet: candidate, errors: [] };
}
