import { describe, expect, it } from "vitest";
import { buildCuttingGeometry } from "./cutting";
import { buildPartDrawing, validatePartDrawing } from "./part-drawing";
import type { BendAxisFeature } from "./part-drawing";
import type { PartContourSet } from "./contours";

const contours: PartContourSet = {
  schemaVersion: 1, id: "part-source", unit: "mm",
  contours: [{
    id: "outer", role: "outer",
    vertices: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 60 }, { x: 0, y: 60 }]
  }]
};
const axis: BendAxisFeature = {
  id: "axis-1", kind: "bend-axis",
  start: { x: 20, y: 0 }, end: { x: 20, y: 60 },
  angleDeg: 90, direction: "down",
  source: { type: "manual", id: "operator-input-1" }
};

describe("canonical part drawing", () => {
  it("composes cutting paths with independently supplied bend axes", () => {
    const cutting = buildCuttingGeometry(contours);
    const drawing = buildPartDrawing(contours, cutting, [axis]);
    expect(drawing.layers.CUT_OUTER.vertices).toEqual(contours.contours[0].vertices);
    expect(drawing.layers.BEND_AXIS).toEqual([axis]);
    expect(validatePartDrawing(drawing, contours, cutting).valid).toBe(true);
  });

  it("does not add bend features when none were supplied", () => {
    const cutting = buildCuttingGeometry(contours);
    const drawing = buildPartDrawing(contours, cutting, []);
    expect(drawing.layers.BEND_AXIS).toEqual([]);
  });

  it("rejects zero-length bend axes", () => {
    const cutting = buildCuttingGeometry(contours);
    expect(() => buildPartDrawing(contours, cutting, [{
      ...axis, start: { x: 5, y: 5 }, end: { x: 5, y: 5 }
    }])).toThrow(/invalid geometry or angle/);
  });

  it("rejects cutting geometry that does not match the source contour set", () => {
    const cutting = buildCuttingGeometry(contours);
    const altered = { ...cutting, sourceContourSetId: "other-part" };
    expect(() => buildPartDrawing(contours, altered, [])).toThrow(/failed validation/);
  });
});


describe("part drawing validation hardening", () => {
  it("rejects self-intersecting cutting paths even without source models", () => {
    const cutting = buildCuttingGeometry(contours);
    const drawing = buildPartDrawing(contours, cutting, []);
    drawing.layers.CUT_OUTER.vertices = [
      { x: 0, y: 0 }, { x: 100, y: 60 }, { x: 100, y: 0 }, { x: 0, y: 60 }
    ];
    const result = validatePartDrawing(drawing);
    expect(result.valid).toBe(false);
    expect(result.errors.some(error => error.includes("self-intersect"))).toBe(true);
  });

  it("rejects a mismatched source cutting-geometry ID", () => {
    const cutting = buildCuttingGeometry(contours);
    const drawing = buildPartDrawing(contours, cutting, []);
    drawing.sourceCuttingGeometryId = "different-cutting-source";
    expect(validatePartDrawing(drawing, contours, cutting).valid).toBe(false);
  });

  it("copies cutting coordinates instead of sharing mutable source arrays", () => {
    const cutting = buildCuttingGeometry(contours);
    const drawing = buildPartDrawing(contours, cutting, []);
    drawing.layers.CUT_OUTER.vertices[0].x = 999;
    expect(cutting.layers.CUT_OUTER.vertices[0].x).toBe(0);
  });

  it("returns validation errors for malformed layer data instead of throwing", () => {
    const result = validatePartDrawing({
      schemaVersion: 1,
      id: "broken",
      unit: "mm",
      sourceContourSetId: "source",
      sourceCuttingGeometryId: "cutting",
      layers: { CUT_OUTER: null, CUT_INNER: [], BEND_AXIS: [] }
    } as never);
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });
});


describe("malformed runtime geometry validation", () => {
  it("rejects non-array cutting vertices without throwing", () => {
    const cutting = buildCuttingGeometry(contours);
    const malformed = {
      ...cutting,
      layers: { ...cutting.layers, CUT_OUTER: { ...cutting.layers.CUT_OUTER, vertices: null } }
    };
    expect(() => validatePartDrawing({
      schemaVersion: 1, id: "drawing", unit: "mm",
      sourceContourSetId: contours.id, sourceCuttingGeometryId: cutting.id,
      layers: { CUT_OUTER: malformed.layers.CUT_OUTER, CUT_INNER: [], BEND_AXIS: [] }
    } as never)).not.toThrow();
    expect(() => buildPartDrawing(contours, malformed as never, [])).toThrow();
  });

  it("rejects malformed cutting layer containers without throwing", async () => {
    const { validateCuttingGeometry } = await import("./cutting");
    expect(() => validateCuttingGeometry(null as never)).not.toThrow();
    expect(validateCuttingGeometry(null as never).valid).toBe(false);
    expect(validateCuttingGeometry({
      schemaVersion: 1, id: "bad", unit: "mm", sourceContourSetId: "source",
      layers: { CUT_OUTER: null, CUT_INNER: null }
    } as never).valid).toBe(false);
  });

  it("rejects a part drawing whose cutting vertices are not an array", () => {
    const cutting = buildCuttingGeometry(contours);
    const drawing = buildPartDrawing(contours, cutting, []);
    (drawing.layers.CUT_OUTER as never as { vertices: unknown }).vertices = null;
    expect(() => validatePartDrawing(drawing)).not.toThrow();
    expect(validatePartDrawing(drawing).valid).toBe(false);
  });
});
