import { buildRectangularBlank } from "./blank";
import type { GeometryDocument } from "./types";
import { buildRectangularBlankDocument } from "./rectangular-part";
import type { DrawingDocumentV1 } from "./document";

export interface CalculatorDrawingDocumentInput {
  developedGeometry: GeometryDocument;
  width: number;
  blankId: string;
  documentId: string;
}

/**
 * Converts the calculator's deterministic tangent-to-tangent geometry into
 * a constant-width rectangular blank and then into the canonical drawing
 * document. Square ends are explicit V1 scope; no reliefs or holes are inferred.
 */
export function buildCalculatorDrawingDocument(
  input: CalculatorDrawingDocumentInput
): DrawingDocumentV1 {
  if (!input || typeof input !== "object") {
    throw new Error("Calculator drawing input is required");
  }
  if (typeof input.blankId !== "string" || !input.blankId.trim() ||
      typeof input.documentId !== "string" || !input.documentId.trim()) {
    throw new Error("Blank and drawing document IDs are required");
  }
  const blank = buildRectangularBlank({
    developedGeometry: input.developedGeometry,
    width: input.width,
    endTreatment: "square",
    blankId: input.blankId
  });
  return buildRectangularBlankDocument({ blank, documentId: input.documentId });
}
