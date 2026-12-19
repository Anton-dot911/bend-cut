import { describe, expect, it } from "vitest";
import { calculateBendAllowance, calculateBendDeduction } from "./bend";

describe("bend calculations", () => {
  it("calculates 90-degree bend allowance using the K-factor model", () => {
    const result = calculateBendAllowance({ thickness: 1.2, insideRadius: 1.5, angleDeg: 90, kFactor: 0.35 });
    expect(result.bendAllowance).toBeCloseTo(3.0159, 3);
  });

  it("calculates bend deduction from two outside setbacks and BA", () => {
    expect(calculateBendDeduction(2.7, 2.7, 3.0159)).toBeCloseTo(2.3841, 3);
  });

  it("rejects invalid K-factor", () => {
    expect(() => calculateBendAllowance({ thickness: 1, insideRadius: 1, angleDeg: 90, kFactor: 1.2 })).toThrow();
  });
});