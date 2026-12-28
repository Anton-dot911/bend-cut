import { describe, expect, it } from "vitest";
import { buildDevelopedGeometry } from "./generate";
import { buildRectangularBlank } from "./blank";
import { buildRectangularBlankDocument } from "./rectangular-part";
import { validateDrawingDocument } from "./document";

const blank = () => buildRectangularBlank({
  developedGeometry: buildDevelopedGeometry({
    straightSegments: [100],
    bendAllowances: [],
    bendAnglesDeg: [],
    documentId: "source-geometry"
  }),
  width: 60,
  blankId: "blank-1"
});

describe("rectangular blank to canonical drawing document", () => {
  it("converts a rectangular blank into one closed outer cutting contour", () => {
    const document = buildRectangularBlankDocument({ blank: blank() });
    expect(document.contourSet.contours).toHaveLength(1);
    expect(document.contourSet.contours[0].vertices).toEqual([
      { x: 0, y: 0 }, { x: 100, y: 0 },
      { x: 100, y: 60 }, { x: 0, y: 60 }
    ]);
    expect(document.cuttingGeometry.layers.CUT_INNER).toEqual([]);
    expect(validateDrawingDocument(document).valid).toBe(true);
  });

  it("adds rectangular through-openings as inner cutting contours", () => {
    const document = buildRectangularBlankDocument({
      blank: blank(),
      openings: [
        { id: "slot-1", x: 10, y: 10, width: 30, height: 8 },
        { id: "window-1", x: 60, y: 15, width: 20, height: 25 }
      ]
    });
    expect(document.contourSet.contours).toHaveLength(3);
    expect(document.cuttingGeometry.layers.CUT_INNER).toHaveLength(2);
    expect(document.cuttingGeometry.layers.CUT_INNER.map(path => path.id))
      .toEqual(["slot-1", "window-1"]);
    expect(validateDrawingDocument(document).valid).toBe(true);
  });

  it("rejects non-positive or non-finite opening dimensions", () => {
    for (const opening of [
      { id: "bad", x: 1, y: 1, width: 0, height: 5 },
      { id: "bad", x: 1, y: 1, width: 5, height: Number.NaN }
    ]) {
      expect(() => buildRectangularBlankDocument({ blank: blank(), openings: [opening] }))
        .toThrow(/dimensions and coordinates/);
    }
  });

  it("rejects openings outside, touching, or overlapping the blank or each other", () => {
    expect(() => buildRectangularBlankDocument({
      blank: blank(),
      openings: [{ id: "outside", x: 95, y: 10, width: 10, height: 10 }]
    })).toThrow(/contours are invalid/);

    expect(() => buildRectangularBlankDocument({
      blank: blank(),
      openings: [{ id: "touching", x: 0, y: 10, width: 10, height: 10 }]
    })).toThrow(/contours are invalid/);

    expect(() => buildRectangularBlankDocument({
      blank: blank(),
      openings: [
        { id: "a", x: 10, y: 10, width: 20, height: 10 },
        { id: "b", x: 25, y: 15, width: 20, height: 10 }
      ]
    })).toThrow(/contours are invalid/);
  });

  it("rejects invalid source blank data", () => {
    const invalid = structuredClone(blank());
    invalid.width = 0;
    expect(() => buildRectangularBlankDocument({ blank: invalid })).toThrow(/Source rectangular blank is invalid/);
  });
});
