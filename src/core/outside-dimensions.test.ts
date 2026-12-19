import { describe, expect, it } from "vitest";
import { calculateFlatPatternFromOutsideDimensions } from "./outside-dimensions";

const bend90 = { thickness: 1.2, insideRadius: 1.5, angleDeg: 90, kFactor: 0.35 };

describe("outside-dimension flat pattern conversion", () => {
  it("subtracts the bend deduction from two outside leg dimensions", () => {
    const result = calculateFlatPatternFromOutsideDimensions({
      outsideLegDimensions: [40, 60],
      bends: [bend90]
    });

    expect(result.outsideDimensionTotal).toBe(100);
    expect(result.bendDeductions[0]).toBeCloseTo(2.3841, 3);
    expect(result.bendDeductionTotal).toBeCloseTo(2.3841, 3);
    expect(result.flatLength).toBeCloseTo(97.6159, 3);
  });

  it("converts a chain with multiple bends independently", () => {
    const result = calculateFlatPatternFromOutsideDimensions({
      outsideLegDimensions: [20, 30, 40],
      bends: [bend90, { ...bend90, angleDeg: 45 }]
    });

    expect(result.outsideDimensionTotal).toBe(90);
    expect(result.bendDeductionTotal).toBeCloseTo(3.1129, 3);
    expect(result.flatLength).toBeCloseTo(86.8871, 3);
  });

  it("supports a straight part with no bends", () => {
    const result = calculateFlatPatternFromOutsideDimensions({
      outsideLegDimensions: [125],
      bends: []
    });
    expect(result.flatLength).toBe(125);
    expect(result.bendDeductionTotal).toBe(0);
  });

  it("rejects a dimension/bend topology mismatch", () => {
    expect(() => calculateFlatPatternFromOutsideDimensions({
      outsideLegDimensions: [20, 30, 40],
      bends: [bend90]
    })).toThrow(/one more outside leg dimension/);
  });

  it("rejects negative or non-finite dimensions", () => {
    expect(() => calculateFlatPatternFromOutsideDimensions({
      outsideLegDimensions: [20, -1],
      bends: [bend90]
    })).toThrow();
    expect(() => calculateFlatPatternFromOutsideDimensions({
      outsideLegDimensions: [20, Number.NaN],
      bends: [bend90]
    })).toThrow();
  });

  it("rejects invalid bend data through the deterministic bend core", () => {
    expect(() => calculateFlatPatternFromOutsideDimensions({
      outsideLegDimensions: [20, 30],
      bends: [{ ...bend90, kFactor: 1.5 }]
    })).toThrow();
  });
});
