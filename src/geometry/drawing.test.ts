import { describe, expect, it } from "vitest";
import { buildDevelopedGeometry } from "./generate";
import { buildRectangularBlank } from "./blank";
import { buildFlatPatternDrawing, validateFlatPatternDrawing } from "./drawing";

describe("layered flat-pattern drawing model V1", () => {
  const inputs = () => {
    const geometry = buildDevelopedGeometry({
      straightSegments: [40, 60, 20],
      bendAllowances: [3, 4],
      bendAnglesDeg: [90, 45],
      bendDirections: ["up", "down"]
    });
    const blank = buildRectangularBlank({ developedGeometry: geometry, width: 50 });
    return { geometry, blank };
  };

  it("keeps cutting edges, bend zones, and assumed bend axes in separate layers", () => {
    const { geometry, blank } = inputs();
    const drawing = buildFlatPatternDrawing(geometry, blank);
    expect(drawing.layers.CUT_OUTER).toHaveLength(4);
    expect(drawing.layers.CUT_OUTER.every(edge => edge.layer === "CUT_OUTER")).toBe(true);
    expect(drawing.layers.BEND_ZONE).toHaveLength(2);
    expect(drawing.layers.BEND_AXIS).toHaveLength(2);
    expect(drawing.layers.BEND_AXIS.map(axis => axis.x)).toEqual([41.5, 105]);
    expect(drawing.layers.BEND_AXIS.every(axis => axis.layer === "BEND_AXIS" && axis.positionConvention === "bend-zone-midpoint-assumption")).toBe(true);
    expect(drawing.layers.BEND_ZONE.map(zone => [zone.xStart, zone.xEnd, zone.yEnd]))
      .toEqual([[40, 43, 50], [103, 107, 50]]);
    expect(validateFlatPatternDrawing(drawing, geometry, blank)).toEqual({ valid: true, errors: [] });
  });

  it("preserves bend direction as metadata and keeps bend axes out of cutting geometry", () => {
    const { geometry, blank } = inputs();
    const drawing = buildFlatPatternDrawing(geometry, blank);
    expect(drawing.layers.BEND_ZONE.map(zone => zone.direction)).toEqual(["up", "down"]);
    expect(drawing.layers.CUT_OUTER).toHaveLength(4);
    expect(drawing.layers.BEND_AXIS.map(axis => axis.direction)).toEqual(["up", "down"]);
  });

  it("rejects an axis moved away from the assumed bend-zone midpoint", () => {
    const { geometry, blank } = inputs();
    const drawing = buildFlatPatternDrawing(geometry, blank);
    const invalid = structuredClone(drawing);
    invalid.layers.BEND_AXIS[0].x += 0.5;
    expect(validateFlatPatternDrawing(invalid, geometry, blank).valid).toBe(false);
  });

  it("rejects a drawing whose bend zone no longer matches source geometry", () => {
    const { geometry, blank } = inputs();
    const drawing = buildFlatPatternDrawing(geometry, blank);
    const invalid = structuredClone(drawing);
    invalid.layers.BEND_ZONE[0].xStart += 1;
    expect(validateFlatPatternDrawing(invalid, geometry, blank).valid).toBe(false);
  });

  it("rejects a drawing whose cutting edge no longer matches source blank", () => {
    const { geometry, blank } = inputs();
    const drawing = buildFlatPatternDrawing(geometry, blank);
    const invalid = structuredClone(drawing);
    invalid.layers.CUT_OUTER[0].end.x += 1;
    expect(validateFlatPatternDrawing(invalid, geometry, blank).valid).toBe(false);
  });
});
