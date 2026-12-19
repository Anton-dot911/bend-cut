import { describe, expect, it } from "vitest";
import { calculateFlatPattern } from "./flat-pattern";

const bend90 = { thickness: 1.2, insideRadius: 1.5, angleDeg: 90, kFactor: 0.35 };

describe("flat pattern calculation", () => {
  it("adds tangent-to-tangent straight lengths and bend allowances", () => {
    const result = calculateFlatPattern({
      straightSegments: [40, 60],
      bends: [bend90]
    });

    expect(result.straightLengthTotal).toBe(100);
    expect(result.bendAllowances[0]).toBeCloseTo(3.0159, 3);
    expect(result.bendAllowanceTotal).toBeCloseTo(3.0159, 3);
    expect(result.flatLength).toBeCloseTo(103.0159, 3);
  });

  it("calculates a chain with multiple bends", () => {
    const result = calculateFlatPattern({
      straightSegments: [20, 30, 40],
      bends: [bend90, { ...bend90, angleDeg: 45 }]
    });

    expect(result.straightLengthTotal).toBe(90);
    expect(result.bendAllowanceTotal).toBeCloseTo(4.5239, 3);
    expect(result.flatLength).toBeCloseTo(94.5239, 3);
  });

  it("supports a straight part with no bends", () => {
    const result = calculateFlatPattern({ straightSegments: [125], bends: [] });
    expect(result.flatLength).toBe(125);
    expect(result.bendAllowanceTotal).toBe(0);
  });

  it("rejects a segment/bend topology mismatch", () => {
    expect(() => calculateFlatPattern({
      straightSegments: [20, 30, 40],
      bends: [bend90]
    })).toThrow(/one more straight segment/);
  });

  it("rejects negative or non-finite straight lengths", () => {
    expect(() => calculateFlatPattern({ straightSegments: [20, -1], bends: [bend90] })).toThrow();
    expect(() => calculateFlatPattern({ straightSegments: [20, Number.NaN], bends: [bend90] })).toThrow();
  });

  it("rejects invalid bend data through the deterministic bend core", () => {
    expect(() => calculateFlatPattern({
      straightSegments: [20, 30],
      bends: [{ ...bend90, kFactor: 1.5 }]
    })).toThrow();
  });
});
