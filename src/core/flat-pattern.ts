import { calculateBendAllowance, type BendInput } from "./bend";

export interface FlatPatternInput {
  /**
   * Straight lengths measured between bend tangent points, in one consistent
   * linear unit (normally mm). This is not an outside-dimension input model.
   */
  straightSegments: number[];
  bends: BendInput[];
}

export interface FlatPatternResult {
  straightLengthTotal: number;
  bendAllowanceTotal: number;
  flatLength: number;
  bendAllowances: number[];
}

/**
 * Calculates the developed length of a one-dimensional chain of straight
 * tangent-to-tangent segments connected by bends.
 *
 * Required topology: number of straight segments = number of bends + 1.
 * Flat length = sum(straight tangent lengths) + sum(bend allowances).
 *
 * Outside dimensions, corner intersections, bend deductions and trimming
 * allowances must be converted/handled separately before using this function.
 */
export function calculateFlatPattern(input: FlatPatternInput): FlatPatternResult {
  if (!Array.isArray(input.straightSegments) || input.straightSegments.length === 0) {
    throw new Error("At least one straight segment is required");
  }
  if (!Array.isArray(input.bends)) {
    throw new Error("Bends must be an array");
  }
  if (input.straightSegments.length !== input.bends.length + 1) {
    throw new Error("A linear chain requires exactly one more straight segment than bends");
  }

  for (const [index, length] of input.straightSegments.entries()) {
    if (!Number.isFinite(length) || length < 0) {
      throw new Error(`Straight segment ${index + 1} must be a non-negative finite number`);
    }
  }

  const bendAllowances = input.bends.map((bend) => calculateBendAllowance(bend).bendAllowance);
  const straightLengthTotal = input.straightSegments.reduce((sum, length) => sum + length, 0);
  const bendAllowanceTotal = bendAllowances.reduce((sum, allowance) => sum + allowance, 0);

  return {
    straightLengthTotal,
    bendAllowanceTotal,
    flatLength: straightLengthTotal + bendAllowanceTotal,
    bendAllowances
  };
}
