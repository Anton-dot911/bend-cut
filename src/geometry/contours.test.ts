import { describe, expect, it } from "vitest";
import { validatePartContourSet, validatePolygonContour, type PartContourSet, type PolygonContour } from "./contours";

const outer: PolygonContour = {
  id: "outer",
  role: "outer",
  vertices: [
    { x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 60 },
    { x: 70, y: 60 }, { x: 70, y: 40 }, { x: 30, y: 40 },
    { x: 30, y: 60 }, { x: 0, y: 60 }
  ]
};
const hole: PolygonContour = {
  id: "hole-1",
  role: "inner",
  vertices: [{ x: 40, y: 10 }, { x: 60, y: 10 }, { x: 60, y: 25 }, { x: 40, y: 25 }]
};
const part = (contours: PolygonContour[]): PartContourSet => ({
  schemaVersion: 1, id: "part-1", unit: "mm", contours
});

describe("polygon contour validation", () => {
  it("accepts rectangles and stepped polygons", () => {
    expect(validatePolygonContour(hole).valid).toBe(true);
    expect(validatePolygonContour(outer).valid).toBe(true);
  });

  it("rejects non-finite coordinates, duplicate closing vertex and zero edges", () => {
    expect(validatePolygonContour({ ...hole, vertices: [...hole.vertices, hole.vertices[0]] }).valid).toBe(false);
    expect(validatePolygonContour({ ...hole, vertices: [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 2, y: 0 }] }).valid).toBe(false);
    expect(validatePolygonContour({ ...hole, vertices: [{ x: 0, y: 0 }, { x: Number.NaN, y: 1 }, { x: 2, y: 0 }] }).valid).toBe(false);
  });

  it("rejects self-intersecting and zero-area rings", () => {
    const bowTie: PolygonContour = {
      id: "bow", role: "outer",
      vertices: [{ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }, { x: 10, y: 0 }]
    };
    expect(validatePolygonContour(bowTie).valid).toBe(false);
    expect(validatePolygonContour({ id: "flat", role: "outer", vertices: [{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 10, y: 0 }] }).valid).toBe(false);
  });
});

describe("part contour-set validation", () => {
  it("accepts a stepped outer perimeter with an inner opening", () => {
    expect(validatePartContourSet(part([outer, hole])).valid).toBe(true);
  });

  it("requires exactly one outer contour", () => {
    expect(validatePartContourSet(part([hole])).valid).toBe(false);
    expect(validatePartContourSet(part([outer, { ...outer, id: "outer-2" }])).valid).toBe(false);
  });

  it("rejects holes outside or touching the outer boundary", () => {
    const outside = { ...hole, id: "outside", vertices: hole.vertices.map(p => ({ x: p.x + 200, y: p.y })) };
    const touching = { ...hole, id: "touching", vertices: [{ x: 0, y: 10 }, { x: 10, y: 10 }, { x: 10, y: 20 }, { x: 0, y: 20 }] };
    expect(validatePartContourSet(part([outer, outside])).valid).toBe(false);
    expect(validatePartContourSet(part([outer, touching])).valid).toBe(false);
  });

  it("rejects overlapping, nested, and touching inner contours", () => {
    const overlap = { ...hole, id: "hole-2", vertices: [{ x: 55, y: 10 }, { x: 75, y: 10 }, { x: 75, y: 20 }, { x: 55, y: 20 }] };
    const nested = { ...hole, id: "hole-2", vertices: [{ x: 45, y: 12 }, { x: 55, y: 12 }, { x: 55, y: 20 }, { x: 45, y: 20 }] };
    const touching = { ...hole, id: "hole-2", vertices: [{ x: 60, y: 10 }, { x: 70, y: 10 }, { x: 70, y: 20 }, { x: 60, y: 20 }] };
    expect(validatePartContourSet(part([outer, hole, overlap])).valid).toBe(false);
    expect(validatePartContourSet(part([outer, hole, nested])).valid).toBe(false);
    expect(validatePartContourSet(part([outer, hole, touching])).valid).toBe(false);
  });

  it("rejects duplicate IDs and unsupported units", () => {
    expect(validatePartContourSet(part([outer, { ...hole, id: "outer" }])).valid).toBe(false);
    expect(validatePartContourSet({ ...part([outer]), unit: "inch" as "mm" }).valid).toBe(false);
  });
});


describe("runtime structure validation", () => {
  it("returns errors instead of throwing for null contours and missing vertex arrays", () => {
    expect(() => validatePolygonContour(null as never)).not.toThrow();
    expect(validatePolygonContour(null as never).valid).toBe(false);
    expect(validatePolygonContour({ id: "bad", role: "outer", vertices: null } as never).valid).toBe(false);
    expect(validatePolygonContour({ id: "bad", role: "outer", vertices: [{ x: 0, y: 0 }, null, { x: 1, y: 1 }] } as never).valid).toBe(false);
  });

  it("rejects malformed part contour-set containers without throwing", () => {
    expect(() => validatePartContourSet(null as never)).not.toThrow();
    expect(validatePartContourSet(null as never).valid).toBe(false);
    expect(validatePartContourSet({ schemaVersion: 1, id: "bad", unit: "mm", contours: null } as never).valid).toBe(false);
    expect(validatePartContourSet({ schemaVersion: 1, id: "bad", unit: "mm", contours: [null] } as never).valid).toBe(false);
  });
});
