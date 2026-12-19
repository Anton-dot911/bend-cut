import { describe, expect, it } from "vitest";
import {
  calculateBendAllowance,
  calculateBendDeduction,
  calculateBendGeometry,
  calculateOutsideSetback
} from "./bend";

const sample = { thickness: 1.2, insideRadius: 1.5, angleDeg: 90, kFactor: 0.35 };

describe("bend allowance", () => {
  it("calculates BA using the material-rotation angle convention", () => {
    expect(calculateBendAllowance(sample).bendAllowance).toBeCloseTo(3.0159, 3);
  });

  it("rejects invalid thickness, radius, angle and K-factor", () => {
    expect(() => calculateBendAllowance({ ...sample, thickness: 0 })).toThrow();
    expect(() => calculateBendAllowance({ ...sample, insideRadius: -1 })).toThrow();
    expect(() => calculateBendAllowance({ ...sample, angleDeg: 0 })).toThrow();
    expect(() => calculateBendAllowance({ ...sample, kFactor: 1.2 })).toThrow();
  });
});

describe("outside setback and bend deduction", () => {
  it("calculates a 90-degree outside setback", () => {
    expect(calculateOutsideSetback(1.2, 1.5, 90)).toBeCloseTo(2.7, 6);
  });

  it("calculates BD consistently from equal setbacks and BA", () => {
    const result = calculateBendGeometry(sample);
    expect(result.outsideSetback).toBeCloseTo(2.7, 6);
    expect(result.bendAllowance).toBeCloseTo(3.0159, 3);
    expect(result.bendDeduction).toBeCloseTo(2.3841, 3);
  });

  it("supports different setbacks in the general BD helper", () => {
    expect(calculateBendDeduction(2.7, 2.5, 3.0159)).toBeCloseTo(2.1841, 3);
  });

  it("rejects 180 degrees for setback geometry because the tangent is undefined", () => {
    expect(() => calculateOutsideSetback(1.2, 1.5, 180)).toThrow();
  });
});
