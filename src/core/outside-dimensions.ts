import { calculateBendGeometry, type BendInput } from "./bend";

export interface OutsideDimensionFlatPatternInput {
  /**
   * One outside leg dimension per straight leg. Each dimension is measured
   * along the outside face between the part end and a theoretical sharp
   * intersection, or between adjacent theoretical sharp intersections.
   * All dimensions use the same linear unit (normally mm).
   */
  outsideLegDimensions: number[];
  bends: BendInput[];
}

export interface OutsideDimensionFlatPatternResult {
  outsideDimensionTotal: number;
  bendDeductions: number[];
  bendDeductionTotal: number;
  flatLength: number;
}

/**
 * Converts a chain of outside leg dimensions to developed length:
 * flatLength = sum(outsideLegDimensions) - sum(bend deductions).
 *
 * Dimension convention: outside dimensions terminate at theoretical sharp
 * intersections. This function does not accept tangent-to-tangent lengths,
 * inside dimensions, or arbitrary overall dimensions.
 */
export function calculateFlatPatternFromOutsideDimensions(
  input: OutsideDimensionFlatPatternInput
): OutsideDimensionFlatPatternResult {
  if (!Array.isArray(input.outsideLegDimensions) || input.outsideLegDimensions.length === 0) {
    throw new Error("At least one outside leg dimension is required");
  }
  if (!Array.isArray(input.bends)) {
    throw new Error("Bends must be an array");
  }
  if (input.outsideLegDimensions.length !== input.bends.length + 1) {
    throw new Error("A linear chain requires exactly one more outside leg dimension than bends");
  }

  for (const [index, dimension] of input.outsideLegDimensions.entries()) {
    if (!Number.isFinite(dimension) || dimension < 0) {
      throw new Error(`Outside leg dimension ${index + 1} must be a non-negative finite number`);
    }
  }

  const bendDeductions = input.bends.map(
    (bend) => calculateBendGeometry(bend).bendDeduction
  );
  const outsideDimensionTotal = input.outsideLegDimensions.reduce(
    (sum, dimension) => sum + dimension,
    0
  );
  const bendDeductionTotal = bendDeductions.reduce((sum, deduction) => sum + deduction, 0);
  const flatLength = outsideDimensionTotal - bendDeductionTotal;

  if (!Number.isFinite(flatLength) || flatLength < 0) {
    throw new Error("Outside dimensions and bend deductions produce an invalid flat length");
  }

  return {
    outsideDimensionTotal,
    bendDeductions,
    bendDeductionTotal,
    flatLength
  };
}
