import { describe, expect, it } from "vitest";
import { calibrateKFactorFromFlatLength } from "./k-factor-calibration";

describe("K-factor calibration from measured flat length", () => {
  it("recovers K from a single 90-degree test bend", () => {
    const result = calibrateKFactorFromFlatLength({
      outsideLegDimensions: [40, 60],
      bends: [{ thickness: 1.2, insideRadius: 1.5, angleDeg: 90 }],
      measuredFlatLength: 97.6159
    });

    expect(result.kFactor).toBeCloseTo(0.35, 3);
  });

  it("recovers one shared K from a multi-bend test part", () => {
    const result = calibrateKFactorFromFlatLength({
      outsideLegDimensions: [20, 30, 40],
      bends: [
        { thickness: 1.2, insideRadius: 1.5, angleDeg: 90 },
        { thickness: 1.2, insideRadius: 1.5, angleDeg: 45 }
      ],
      measuredFlatLength: 86.8871
    });

    expect(result.kFactor).toBeCloseTo(0.35, 3);
  });

  it("rejects calibration without bends or with mismatched topology", () => {
    expect(() => calibrateKFactorFromFlatLength({
      outsideLegDimensions: [100], bends: [], measuredFlatLength: 100
    })).toThrow(/at least one bend/);
    expect(() => calibrateKFactorFromFlatLength({
      outsideLegDimensions: [20, 30, 40],
      bends: [{ thickness: 1.2, insideRadius: 1.5, angleDeg: 90 }],
      measuredFlatLength: 90
    })).toThrow(/one more outside leg/);
  });

  it("rejects measured data that implies K outside the supported range", () => {
    expect(() => calibrateKFactorFromFlatLength({
      outsideLegDimensions: [40, 60],
      bends: [{ thickness: 1.2, insideRadius: 1.5, angleDeg: 90 }],
      measuredFlatLength: 99
    })).toThrow(/outside the supported range/);
  });

  it("rejects invalid measurements and bend geometry", () => {
    expect(() => calibrateKFactorFromFlatLength({
      outsideLegDimensions: [40, 60],
      bends: [{ thickness: 1.2, insideRadius: 1.5, angleDeg: 90 }],
      measuredFlatLength: Number.NaN
    })).toThrow();
    expect(() => calibrateKFactorFromFlatLength({
      outsideLegDimensions: [40, 60],
      bends: [{ thickness: 1.2, insideRadius: 1.5, angleDeg: 180 }],
      measuredFlatLength: 98
    })).toThrow();
  });
});
