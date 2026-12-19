/**
 * Deterministic sheet-metal bend geometry.
 *
 * Angle convention: angleDeg is the material's rotation through the bend
 * (the change in direction of the sheet), not the final included angle.
 *
 * Units: all linear dimensions use the same unit (normally millimetres).
 * BA = angleRad * (insideRadius + K * thickness)
 * OSSB = (insideRadius + thickness) * tan(angleRad / 2)
 * BD = OSSB1 + OSSB2 - BA
 *
 * K-factor and inside radius are process/material/tooling dependent.
 * This module does not infer or calibrate them.
 */
export interface BendInput {
  thickness: number;
  insideRadius: number;
  angleDeg: number;
  kFactor: number;
}

export interface BendResult {
  bendAllowance: number;
  assumptions: string[];
}

export interface BendGeometryResult extends BendResult {
  outsideSetback: number;
  bendDeduction: number;
}

function assertPositive(name: string, value: number): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${name} must be a positive finite number`);
  }
}

function assertBendAngle(angleDeg: number, allow180 = true): void {
  const upperBound = allow180 ? 180 : Number.POSITIVE_INFINITY;
  if (!Number.isFinite(angleDeg) || angleDeg <= 0 || angleDeg > upperBound || (!allow180 && angleDeg >= 180)) {
    throw new Error(allow180
      ? "Bend angle must be greater than 0 and no more than 180 degrees"
      : "Bend angle must be greater than 0 and less than 180 degrees for setback geometry");
  }
}

function validateBendInput(input: BendInput): void {
  assertPositive("Thickness", input.thickness);
  assertPositive("Inside radius", input.insideRadius);
  assertBendAngle(input.angleDeg);
  if (!Number.isFinite(input.kFactor) || input.kFactor < 0 || input.kFactor > 1) {
    throw new Error("K-factor must be between 0 and 1");
  }
}

export function calculateBendAllowance(input: BendInput): BendResult {
  validateBendInput(input);
  const angleRad = input.angleDeg * Math.PI / 180;
  return {
    bendAllowance: angleRad * (input.insideRadius + input.kFactor * input.thickness),
    assumptions: [
      "Uses the neutral-axis K-factor model.",
      "Assumes a constant inside radius through the bend.",
      "K-factor and inside radius must represent the actual material, tooling, and forming process."
    ]
  };
}

/** Outside setback for one bend, using the material-rotation angle convention. */
export function calculateOutsideSetback(
  thickness: number,
  insideRadius: number,
  angleDeg: number
): number {
  assertPositive("Thickness", thickness);
  assertPositive("Inside radius", insideRadius);
  assertBendAngle(angleDeg, false);
  const angleRad = angleDeg * Math.PI / 180;
  return (insideRadius + thickness) * Math.tan(angleRad / 2);
}

/** BD for a symmetric bend with equal outside setbacks on both sides. */
export function calculateBendGeometry(input: BendInput): BendGeometryResult {
  const allowance = calculateBendAllowance(input);
  const outsideSetback = calculateOutsideSetback(
    input.thickness,
    input.insideRadius,
    input.angleDeg
  );
  return {
    ...allowance,
    outsideSetback,
    bendDeduction: calculateBendDeduction(outsideSetback, outsideSetback, allowance.bendAllowance)
  };
}

/** General BD helper for two potentially different outside setbacks. */
export function calculateBendDeduction(
  outsideSetback1: number,
  outsideSetback2: number,
  bendAllowance: number
): number {
  for (const [name, value] of [["Outside setback 1", outsideSetback1], ["Outside setback 2", outsideSetback2], ["Bend allowance", bendAllowance]] as const) {
    if (!Number.isFinite(value) || value < 0) {
      throw new Error(`${name} must be a non-negative finite number`);
    }
  }
  return outsideSetback1 + outsideSetback2 - bendAllowance;
}
