import { describe, expect, it } from "vitest";
import { buildDevelopedGeometry } from "./generate";
import { buildCalculatorDrawingDocument } from "./calculator-document";
import { validateDrawingDocument } from "./document";

describe("calculator to canonical drawing document workflow", () => {
  const geometry = () => buildDevelopedGeometry({
    straightSegments: [40, 60],
    bendAllowances: [3.25],
    bendAnglesDeg: [90],
    bendDirections: ["unspecified"],
    documentId: "calculator-geometry"
  });

  it("creates a validated rectangular cutting document from calculator geometry", () => {
    const document = buildCalculatorDrawingDocument({
      developedGeometry: geometry(),
      width: 50,
      blankId: "blank-1",
      documentId: "drawing-1"
    });
    expect(document.id).toBe("drawing-1");
    expect(document.contourSet.contours).toHaveLength(1);
    expect(document.contourSet.contours[0].vertices).toEqual([
      { x: 0, y: 0 }, { x: 103.25, y: 0 },
      { x: 103.25, y: 50 }, { x: 0, y: 50 }
    ]);
    expect(document.cuttingGeometry.layers.CUT_OUTER).toHaveLength(1);
    expect(document.cuttingGeometry.layers.CUT_INNER).toHaveLength(0);
    expect(document.drawingEntities).toEqual([]);
    expect(validateDrawingDocument(document).valid).toBe(true);
  });

  it("rejects invalid blank width rather than creating a partial document", () => {
    for (const width of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => buildCalculatorDrawingDocument({
        developedGeometry: geometry(), width, blankId: "blank-1", documentId: "drawing-1"
      })).toThrow(/width/);
    }
  });

  it("requires explicit unique document identifiers", () => {
    expect(() => buildCalculatorDrawingDocument({
      developedGeometry: geometry(), width: 50, blankId: " ", documentId: "drawing-1"
    })).toThrow(/IDs are required/);
  });
});
