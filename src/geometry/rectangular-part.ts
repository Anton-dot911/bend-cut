import type { FlatPatternBlank } from "./blank";
import { validateFlatPatternBlank } from "./blank";
import { buildDrawingDocument } from "./document";
import type { DrawingDocumentV1 } from "./document";
import { validatePartContourSet } from "./contours";
import type { PartContourSet, PolygonContour } from "./contours";

export interface RectangularOpening {
  /** Stable unique ID within the resulting drawing document. */
  id: string;
  /** X coordinate of the lower-left corner, in mm. */
  x: number;
  /** Y coordinate of the lower-left corner, in mm. */
  y: number;
  width: number;
  height: number;
}

export interface RectangularBlankDocumentInput {
  blank: FlatPatternBlank;
  openings?: RectangularOpening[];
  documentId?: string;
}

/**
 * Converts an existing rectangular blank into canonical polygon contours.
 * V1 supports rectangular inner openings only. Circular holes require analytic
 * curve support and are deliberately not approximated by polygon segments.
 */
export function buildRectangularBlankDocument(
  input: RectangularBlankDocumentInput
): DrawingDocumentV1 {
  const blankValidation = validateFlatPatternBlank(input.blank);
  if (!blankValidation.valid) {
    throw new Error(`Source rectangular blank is invalid: ${blankValidation.errors.join("; ")}`);
  }

  const openings = input.openings ?? [];
  if (!Array.isArray(openings)) {
    throw new Error("Rectangular openings must be an array");
  }

  const outer: PolygonContour = {
    id: `${input.blank.id}:outer`,
    role: "outer",
    vertices: input.blank.cuttingContour.edges.map(edge => ({
      x: edge.start.x,
      y: edge.start.y
    }))
  };

  const inner: PolygonContour[] = openings.map((opening, index) => {
    if (!opening || typeof opening !== "object" || Array.isArray(opening)) {
      throw new Error(`Rectangular opening ${index + 1} must be an object`);
    }
    if (typeof opening.id !== "string" || !opening.id.trim()) {
      throw new Error(`Rectangular opening ${index + 1} requires an ID`);
    }
    if (![opening.x, opening.y, opening.width, opening.height].every(Number.isFinite) ||
        opening.width <= 0 || opening.height <= 0) {
      throw new Error(`Rectangular opening ${index + 1} dimensions and coordinates must be finite; width and height must be positive`);
    }
    return {
      id: opening.id,
      role: "inner",
      vertices: [
        { x: opening.x, y: opening.y },
        { x: opening.x + opening.width, y: opening.y },
        { x: opening.x + opening.width, y: opening.y + opening.height },
        { x: opening.x, y: opening.y + opening.height }
      ]
    };
  });

  const contourSet: PartContourSet = {
    schemaVersion: 1,
    id: `${input.blank.id}:contours`,
    unit: "mm",
    contours: [outer, ...inner]
  };
  const validation = validatePartContourSet(contourSet);
  if (!validation.valid) {
    throw new Error(`Generated rectangular blank contours are invalid: ${validation.errors.join("; ")}`);
  }

  return buildDrawingDocument(
    contourSet,
    [],
    input.documentId ?? `${input.blank.id}:document`
  );
}
