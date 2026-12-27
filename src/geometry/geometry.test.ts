import { describe, expect, it } from "vitest";
import { buildDevelopedGeometry, validateDevelopedGeometry } from "./index";

describe("developed geometry V1", () => {
  it("builds a straight part with no bends", () => {
    const result = buildDevelopedGeometry({
      straightSegments: [100],
      bendAllowances: [],
      bendAnglesDeg: []
    });

    expect(result.developedPath.totalLength).toBe(100);
    expect(result.developedPath.segments).toHaveLength(1);
    expect(result.developedPath.segments[0].start).toEqual({ x: 0, y: 0 });
    expect(result.developedPath.segments[0].end).toEqual({ x: 100, y: 0 });
    expect(result.bendStations).toHaveLength(0);
  });

  it("places the bend allowance and station on a straight developed axis", () => {
    const result = buildDevelopedGeometry({
      straightSegments: [40, 60],
      bendAllowances: [3],
      bendAnglesDeg: [90]
    });

    expect(result.developedPath.totalLength).toBe(103);
    expect(result.bendStations[0]).toMatchObject({
      zoneStart: 40,
      zoneEnd: 43,
      station: 41.5,
      bendAllowance: 3,
      angleDeg: 90,
      direction: "unspecified"
    });
    expect(result.developedPath.segments[2].end).toEqual({ x: 103, y: 0 });
    expect(result.developedPath.segments.every((segment) =>
      segment.start.y === 0 && segment.end.y === 0
    )).toBe(true);
  });

  it("does not change flat coordinates for different bend directions", () => {
    const base = {
      straightSegments: [40, 60],
      bendAllowances: [3],
      bendAnglesDeg: [90]
    };
    const up = buildDevelopedGeometry({ ...base, bendDirections: ["up"] });
    const down = buildDevelopedGeometry({ ...base, bendDirections: ["down"] });

    expect(up.developedPath).toEqual(down.developedPath);
    expect(up.bendStations[0].direction).toBe("up");
    expect(down.bendStations[0].direction).toBe("down");
  });

  it("builds multiple contiguous bend zones deterministically", () => {
    const input = {
      straightSegments: [20, 30, 40],
      bendAllowances: [2, 4],
      bendAnglesDeg: [90, 45]
    };
    const first = buildDevelopedGeometry(input);
    const second = buildDevelopedGeometry(input);

    expect(first).toEqual(second);
    expect(first.developedPath.totalLength).toBe(96);
    expect(first.bendStations.map((bend) => [bend.zoneStart, bend.zoneEnd, bend.station]))
      .toEqual([[20, 22, 21], [52, 56, 54]]);
  });

  it("rejects mismatched input arrays", () => {
    expect(() => buildDevelopedGeometry({
      straightSegments: [20, 30, 40],
      bendAllowances: [2],
      bendAnglesDeg: [90]
    })).toThrow(/one more straight segment/);
    expect(() => buildDevelopedGeometry({
      straightSegments: [20, 30],
      bendAllowances: [2],
      bendAnglesDeg: []
    })).toThrow(/angle count/);
  });

  it("rejects invalid lengths and angles", () => {
    for (const value of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => buildDevelopedGeometry({
        straightSegments: [value],
        bendAllowances: [],
        bendAnglesDeg: []
      })).toThrow();
    }
    expect(() => buildDevelopedGeometry({
      straightSegments: [20, 30],
      bendAllowances: [0],
      bendAnglesDeg: [90]
    })).toThrow();
    expect(() => buildDevelopedGeometry({
      straightSegments: [20, 30],
      bendAllowances: [2],
      bendAnglesDeg: [181]
    })).toThrow();
  });

  it("validates imported geometry and detects discontinuity", () => {
    const document = buildDevelopedGeometry({
      straightSegments: [40, 60],
      bendAllowances: [3],
      bendAnglesDeg: [90]
    });
    expect(validateDevelopedGeometry(document).valid).toBe(true);

    const invalid = structuredClone(document);
    invalid.developedPath.segments[1].start.x += 0.01;
    expect(validateDevelopedGeometry(invalid).errors).toContain(
      "Segment 2 is discontinuous from the previous segment"
    );
  });

  it("detects duplicate entity IDs", () => {
    const document = buildDevelopedGeometry({
      straightSegments: [40, 60],
      bendAllowances: [3],
      bendAnglesDeg: [90]
    });
    const invalid = structuredClone(document);
    invalid.bendStations[0].id = invalid.developedPath.segments[0].id;
    expect(validateDevelopedGeometry(invalid).errors).toContain("Geometry entity IDs must be unique");
  });
});
