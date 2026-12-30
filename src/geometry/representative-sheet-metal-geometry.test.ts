import { describe, expect, it } from "vitest";
import { buildDrawingDocumentV3, validateDrawingDocument } from "./document";
import type { AnalyticContourSet, AnalyticContourSegment } from "./analytic-contours";
import type { AnalyticCuttingArc } from "./analytic-cutting";

/**
 * Synthetic production-style reference part:
 * 100 x 60 mm mounting plate, R5 external corners, two Ø6 through-holes,
 * and one 30 x 8 mm obround slot. These are test dimensions, not inferred
 * process values or a claim about a specific manufactured component.
 */
const roundedPlate: AnalyticContourSet = {
  schemaVersion: 1,
  id: "fixture-rounded-mounting-plate",
  unit: "mm",
  contours: [
    {
      id: "plate-outer",
      role: "outer",
      segments: [
        { id: "outer-bottom", kind: "line", start: { x: 5, y: 0 }, end: { x: 95, y: 0 } },
        { id: "outer-bottom-right-r5", kind: "arc", center: { x: 95, y: 5 }, radius: 5, startAngleDeg: 270, endAngleDeg: 0, direction: "ccw" },
        { id: "outer-right", kind: "line", start: { x: 100, y: 5 }, end: { x: 100, y: 55 } },
        { id: "outer-top-right-r5", kind: "arc", center: { x: 95, y: 55 }, radius: 5, startAngleDeg: 0, endAngleDeg: 90, direction: "ccw" },
        { id: "outer-top", kind: "line", start: { x: 95, y: 60 }, end: { x: 5, y: 60 } },
        { id: "outer-top-left-r5", kind: "arc", center: { x: 5, y: 55 }, radius: 5, startAngleDeg: 90, endAngleDeg: 180, direction: "ccw" },
        { id: "outer-left", kind: "line", start: { x: 0, y: 55 }, end: { x: 0, y: 5 } },
        { id: "outer-bottom-left-r5", kind: "arc", center: { x: 5, y: 5 }, radius: 5, startAngleDeg: 180, endAngleDeg: 270, direction: "ccw" }
      ]
    },
    {
      id: "slot-obround",
      role: "inner",
      segments: [
        { id: "slot-top", kind: "line", start: { x: 35, y: 44 }, end: { x: 65, y: 44 } },
        { id: "slot-right-r4", kind: "arc", center: { x: 65, y: 40 }, radius: 4, startAngleDeg: 90, endAngleDeg: 270, direction: "cw" },
        { id: "slot-bottom", kind: "line", start: { x: 65, y: 36 }, end: { x: 35, y: 36 } },
        { id: "slot-left-r4", kind: "arc", center: { x: 35, y: 40 }, radius: 4, startAngleDeg: 270, endAngleDeg: 90, direction: "cw" }
      ]
    }
  ]
};

const throughHoles = [
  { id: "mount-hole-left", kind: "circle-hole" as const, center: { x: 25, y: 20 }, radius: 3 },
  { id: "mount-hole-right", kind: "circle-hole" as const, center: { x: 75, y: 20 }, radius: 3 }
];

describe("representative sheet-metal cutting geometry", () => {
  it("preserves a rounded plate, obround slot, and exact through-holes", () => {
    const document = buildDrawingDocumentV3(roundedPlate, throughHoles, [], "fixture-rounded-plate");

    expect(validateDrawingDocument(document)).toEqual({ valid: true, errors: [] });
    expect(document.analyticContourSet).toEqual(roundedPlate);
    expect(document.cuttingGeometry.geometryKind).toBe("nominal");
    expect(document.cuttingGeometry.units).toBe("mm");

    const outer = document.cuttingGeometry.contours.find(contour => contour.role === "outer");
    const slot = document.cuttingGeometry.contours.find(contour => contour.sourceContourId === "slot-obround");
    expect(outer?.segments).toHaveLength(8);
    expect(outer?.segments.filter(segment => segment.kind === "ARC")).toHaveLength(4);
    expect(slot?.segments).toHaveLength(4);
    expect(slot?.segments.filter(segment => segment.kind === "ARC")).toHaveLength(2);

    expect(document.cuttingGeometry.circles).toEqual([
      { id: "cut:fixture-rounded-mounting-plate:mount-hole-left", sourceCircleId: "mount-hole-left", center: { x: 25, y: 20 }, radius: 3 },
      { id: "cut:fixture-rounded-mounting-plate:mount-hole-right", sourceCircleId: "mount-hole-right", center: { x: 75, y: 20 }, radius: 3 }
    ]);
  });

  it("rejects a mounting hole moved into the obround slot", () => {
    expect(() => buildDrawingDocumentV3(roundedPlate, [
      { id: "overlapping-hole", kind: "circle-hole", center: { x: 50, y: 40 }, radius: 3 }
    ])).toThrow(/boundary|contour|overlap/i);
  });

  it("does not alter exact source arc parameters when deriving cutting geometry", () => {
    const document = buildDrawingDocumentV3(roundedPlate, throughHoles, [], "fixture-arc-roundtrip");
    const sourceArcs: AnalyticContourSegment[] = roundedPlate.contours.flatMap(contour =>
      contour.segments.filter((segment): segment is Extract<AnalyticContourSegment, { kind: "arc" }> => segment.kind === "arc")
    );
    const cuttingArcs = document.cuttingGeometry.contours.flatMap(contour =>
      contour.segments.filter((segment): segment is AnalyticCuttingArc => segment.kind === "ARC")
    );

    expect(cuttingArcs).toHaveLength(sourceArcs.length);
    sourceArcs.forEach((source, index) => {
      const cutting = cuttingArcs[index];
      expect(cutting).toMatchObject({
        center: source.center,
        radius: source.radius,
        startAngleDeg: source.startAngleDeg,
        endAngleDeg: source.endAngleDeg,
        direction: source.direction
      });
    });
  });
});
