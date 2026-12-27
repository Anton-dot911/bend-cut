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

  it("keeps cutting edges and bend zones in separate layers", () => {
    const { geometry, blank } = inputs();
    const drawing = buildFlatPatternDrawing(geometry, blank);
    expect(drawing.layers.CUT_OUTER).toHaveLength(4);
    expect(drawing.layers.CUT_OUTER.every(edge => edge.layer === "CUT_OUTER")).toBe(true);
    expect(drawing.layers.BEND_ZONE).toHaveLength(2);
    expect(drawing.layers.BEND_ZONE.map(zone => [zone.xStart, zone.xEnd, zone.yEnd]))
      .toEqual([[40, 43, 50], [103, 107, 50]]);
    expect(validateFlatPatternDrawing(drawing, geometry, blank)).toEqual({ valid: true, errors: [] });
  });

  it("preserves bend direction as metadata and does not create cutting edges from bend zones", () => {
    const { geometry, blank } = inputs();
    const drawing = buildFlatPatternDrawing(geometry, blank);
    expect(drawing.layers.BEND_ZONE.map(zone => zone.direction)).toEqual(["up", "down"]);
    expect(drawing.layers.CUT_OUTER).toHaveLength(4);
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
