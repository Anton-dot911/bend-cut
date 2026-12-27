import { describe, expect, it } from "vitest";
import { buildDevelopedGeometry } from "./generate";
import { buildRectangularBlank, validateFlatPatternBlank } from "./blank";

describe("rectangular flat-pattern blank V1", () => {
  const source = () => buildDevelopedGeometry({
    straightSegments: [40, 60],
    bendAllowances: [3],
    bendAnglesDeg: [90]
  });

  it("builds a closed constant-width blank from developed length", () => {
    const geometry = source();
    const blank = buildRectangularBlank({ developedGeometry: geometry, width: 50 });

    expect(blank.cuttingContour.closed).toBe(true);
    expect(blank.cuttingContour.edges).toHaveLength(4);
    expect(blank.cuttingContour.perimeter).toBe(306);
    expect(blank.cuttingContour.edges.map(edge => edge.length)).toEqual([103, 50, 103, 50]);
    expect(validateFlatPatternBlank(blank, geometry)).toEqual({ valid: true, errors: [] });
  });

  it("uses an explicit square end treatment by default", () => {
    expect(buildRectangularBlank({ developedGeometry: source(), width: 20 }).endTreatment)
      .toBe("square");
  });

  it("rejects invalid width and unsupported end treatment", () => {
    for (const width of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => buildRectangularBlank({ developedGeometry: source(), width })).toThrow(/width/);
    }
    expect(() => buildRectangularBlank({
      developedGeometry: source(),
      width: 20,
      endTreatment: "rounded" as "square"
    })).toThrow(/end treatment/);
  });

  it("rejects a contour with a broken edge connection", () => {
    const geometry = source();
    const blank = buildRectangularBlank({ developedGeometry: geometry, width: 50 });
    const invalid = structuredClone(blank);
    invalid.cuttingContour.edges[1].start.x += 1;
    expect(validateFlatPatternBlank(invalid, geometry).valid).toBe(false);
  });

  it("rejects contour data that does not match its source geometry", () => {
    const geometry = source();
    const blank = buildRectangularBlank({ developedGeometry: geometry, width: 50 });
    const invalid = structuredClone(blank);
    invalid.cuttingContour.edges[0].end.x = 104;
    expect(validateFlatPatternBlank(invalid, geometry).errors)
      .toContain("Contour edge 1 length does not match its coordinates");
  });
});
