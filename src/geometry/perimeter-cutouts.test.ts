import { describe, expect, it } from "vitest";
import { buildSteppedPerimeter } from "./perimeter-stepped";
import { buildPerimeterCutoutDocument, buildRectangularOpening } from "./perimeter-cutouts";
import { getDerivedGeometryStatus } from "./document";

const perimeter = () => buildSteppedPerimeter({
  thickness: 1.2, baseWidth: 100, baseHeight: 60,
  edges: { left: { bends: [] }, right: { bends: [] }, bottom: { bends: [] }, top: { bends: [] } }
}, { left: [], right: [], bottom: [], top: [] });
describe("perimeter through-cut features", () => {
  it("preserves exact circles and rounded rectangle arcs in V3", () => {
    const result = buildPerimeterCutoutDocument(perimeter(), [
      { kind: "rectangle", x: 20, y: 15, width: 50, height: 20, radius: 4 },
      { kind: "circle", x: 10, y: 10, diameter: 7.5 }
    ]);
    const geometry = result.document.cuttingGeometry;
    expect(geometry.contours[1].segments.filter(s => s.kind === "ARC")).toHaveLength(4);
    expect(geometry.contours[1].segments.filter(s => s.kind === "LINE")).toHaveLength(4);
    expect(geometry.circles[0].radius).toBe(3.75);
    expect(result.netArea).toBeCloseTo(6000 - 1000 + (4 - Math.PI) * 16 - Math.PI * 3.75 ** 2, 8);
    expect(getDerivedGeometryStatus(result.document).status).toBe("VALID");
    expect(result.document.drawingEntities).toEqual([]);
  });
  it("supports sharp rectangles with four lines and rejects degenerate radii", () => {
    expect(buildRectangularOpening({ kind: "rectangle", x: 1, y: 1, width: 10, height: 8, radius: 0 }, "r").segments).toHaveLength(4);
    expect(() => buildRectangularOpening({ kind: "rectangle", x: 1, y: 1, width: 10, height: 8, radius: 4 }, "r")).toThrow();
  });
  it("rejects touching outer edge, overlapping circles and holes in openings", () => {
    expect(() => buildPerimeterCutoutDocument(perimeter(), [{ kind: "circle", x: 3, y: 20, diameter: 6 }])).toThrow();
    expect(() => buildPerimeterCutoutDocument(perimeter(), [
      { kind: "circle", x: 10, y: 10, diameter: 8 }, { kind: "circle", x: 14, y: 10, diameter: 8 }
    ])).toThrow();
    expect(() => buildPerimeterCutoutDocument(perimeter(), [
      { kind: "rectangle", x: 20, y: 15, width: 50, height: 20, radius: 4 },
      { kind: "circle", x: 30, y: 20, diameter: 2 }
    ])).toThrow();
  });
  it("rejects an opening crossing the outer boundary", () => {
    expect(() => buildPerimeterCutoutDocument(perimeter(), [
      { kind: "rectangle", x: 90, y: 15, width: 20, height: 20, radius: 2 }
    ])).toThrow();
  });
});
