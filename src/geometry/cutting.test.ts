import { describe, expect, it } from "vitest";
import { buildCuttingGeometry, validateCuttingGeometry } from "./cutting";
import type { PartContourSet } from "./contours";

const source: PartContourSet = {
  schemaVersion: 1,
  id: "part-1",
  unit: "mm",
  contours: [
    {
      id: "outer-1",
      role: "outer",
      vertices: [
        { x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 60 },
        { x: 70, y: 60 }, { x: 70, y: 40 }, { x: 30, y: 40 },
        { x: 30, y: 60 }, { x: 0, y: 60 }
      ]
    },
    {
      id: "window-1",
      role: "inner",
      vertices: [{ x: 40, y: 10 }, { x: 60, y: 10 }, { x: 60, y: 25 }, { x: 40, y: 25 }]
    },
    {
      id: "hole-2",
      role: "inner",
      vertices: [{ x: 5, y: 10 }, { x: 15, y: 10 }, { x: 15, y: 20 }, { x: 5, y: 20 }]
    }
  ]
};

describe("cutting geometry layers", () => {
  it("creates one outer and all inner closed cutting paths", () => {
    const result = buildCuttingGeometry(source);
    expect(result.layers.CUT_OUTER.vertices).toEqual(source.contours[0].vertices);
    expect(result.layers.CUT_INNER).toHaveLength(2);
    expect(result.layers.CUT_INNER.map(path => path.id)).toEqual(["window-1", "hole-2"]);
    expect(result.layers.CUT_OUTER.closed).toBe(true);
    expect(result.layers.CUT_INNER.every(path => path.closed)).toBe(true);
    expect(validateCuttingGeometry(result, source).valid).toBe(true);
  });

  it("rejects invalid source contour sets", () => {
    const invalid = { ...source, contours: [source.contours[0], {
      ...source.contours[1],
      vertices: [{ x: 200, y: 200 }, { x: 210, y: 200 }, { x: 210, y: 210 }, { x: 200, y: 210 }]
    }] };
    expect(() => buildCuttingGeometry(invalid)).toThrow(/Source contour set is invalid/);
  });

  it("rejects altered cutting paths when source correspondence is checked", () => {
    const result = buildCuttingGeometry(source);
    const changed = {
      ...result,
      layers: {
        ...result.layers,
        CUT_OUTER: {
          ...result.layers.CUT_OUTER,
          vertices: result.layers.CUT_OUTER.vertices.map((point, index) =>
            index === 1 ? { x: point.x + 1, y: point.y } : point
          )
        }
      }
    };
    expect(validateCuttingGeometry(changed, source).valid).toBe(false);
  });

  it("keeps cutting geometry free of bend and annotation layers", () => {
    const result = buildCuttingGeometry(source);
    expect(Object.keys(result.layers).sort()).toEqual(["CUT_INNER", "CUT_OUTER"]);
  });
});
