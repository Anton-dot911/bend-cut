import { calculateOutsideSetback, type BendInput } from "./bend";

export interface KFactorCalibrationInput {
  /** Outside dimensions measured to theoretical sharp intersections, mm or another consistent unit. */
  outsideLegDimensions: number[];
  /** Bend inputs; their kFactor values are ignored because K is the unknown being solved. */
  bends: Omit<BendInput, "kFactor">[];
  /** Actual measured blank length from a controlled test, in the same unit. */
  measuredFlatLength: number;
}

export interface KFactorCalibrationResult {
  kFactor: number;
  measuredFlatLength: number;
  outsideDimensionTotal: number;
  outsideSetbackTotal: number;
  bendAngleThicknessTotal: number;
  assumptions: string[];
}

/**
 * Solves one shared effective K-factor from a measured test blank:
 * flat = sum(outside dimensions) - 2*sum(OSSB) + sum(angleRad*(R + K*t)).
 *
 * All bends in the calibration sample are assumed to share one effective K.
 * The dimensions must follow the theoretical-sharp outside convention.
 */
export function calibrateKFactorFromFlatLength(
  input: KFactorCalibrationInput
): KFactorCalibrationResult {
  if (!Array.isArray(input.outsideLegDimensions) || input.outsideLegDimensions.length === 0) {
    throw new Error("At least one outside leg dimension is required");
  }
  if (!Array.isArray(input.bends) || input.bends.length === 0) {
    throw new Error("At least one bend is required for K-factor calibration");
  }
  if (input.outsideLegDimensions.length !== input.bends.length + 1) {
    throw new Error("A linear chain requires exactly one more outside leg dimension than bends");
  }
  if (!Number.isFinite(input.measuredFlatLength) || input.measuredFlatLength <= 0) {
    throw new Error("Measured flat length must be a positive finite number");
  }
  for (const [index, dimension] of input.outsideLegDimensions.entries()) {
    if (!Number.isFinite(dimension) || dimension < 0) {
      throw new Error(`Outside leg dimension ${index + 1} must be a non-negative finite number`);
    }
  }

  let outsideSetbackTotal = 0;
  let bendAngleThicknessTotal = 0;
  let bendAngleRadiusTotal = 0;

  for (const bend of input.bends) {
    if (!Number.isFinite(bend.thickness) || bend.thickness <= 0) {
      throw new Error("Bend thickness must be a positive finite number");
    }
    if (!Number.isFinite(bend.insideRadius) || bend.insideRadius <= 0) {
      throw new Error("Inside radius must be a positive finite number");
    }
    if (!Number.isFinite(bend.angleDeg) || bend.angleDeg <= 0 || bend.angleDeg >= 180) {
      throw new Error("Bend angle must be greater than 0 and less than 180 degrees");
    }
    const angleRad = bend.angleDeg * Math.PI / 180;
    outsideSetbackTotal += calculateOutsideSetback(
      bend.thickness,
      bend.insideRadius,
      bend.angleDeg
    );
    bendAngleThicknessTotal += angleRad * bend.thickness;
    bendAngleRadiusTotal += angleRad * bend.insideRadius;
  }

  const outsideDimensionTotal = input.outsideLegDimensions.reduce((sum, value) => sum + value, 0);
  if (!Number.isFinite(bendAngleThicknessTotal) || bendAngleThicknessTotal <= 0) {
    throw new Error("Calibration geometry does not provide a valid K-factor solution");
  }

  const kFactor = (
    input.measuredFlatLength
    - outsideDimensionTotal
    + 2 * outsideSetbackTotal
    - bendAngleRadiusTotal
  ) / bendAngleThicknessTotal;

  if (!Number.isFinite(kFactor) || kFactor < 0 || kFactor > 1) {
    throw new Error("Measured data produces a K-factor outside the supported range [0, 1]");
  }

  return {
    kFactor,
    measuredFlatLength: input.measuredFlatLength,
    outsideDimensionTotal,
    outsideSetbackTotal,
    bendAngleThicknessTotal,
    assumptions: [
      "All bends in the calibration sample share one effective K-factor.",
      "Outside dimensions are measured to theoretical sharp intersections.",
      "Measured blank length and all input dimensions use the same unit.",
      "The result is specific to the tested material, thickness, tooling, and forming process."
    ]
  };
}
