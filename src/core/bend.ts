/**
 * Sheet-metal bend calculations.
 *
 * Convention: bend angle is the material's included rotation angle (0..180 deg).
 * BA = angleRad * (insideRadius + K * thickness).
 *
 * K is process/material/tooling dependent. This module never guesses it.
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

function assertPositive(name: string, value: number): void {
  if (!Number.isFinite(value) || value <= 0) throw new Error(`${name} must be a positive finite number`);
}

export function calculateBendAllowance(input: BendInput): BendResult {
  assertPositive("Thickness", input.thickness);
  assertPositive("Inside radius", input.insideRadius);
  if (!Number.isFinite(input.angleDeg) || input.angleDeg <= 0 || input.angleDeg > 180) {
    throw new Error("Bend angle must be greater than 0 and no more than 180 degrees");
  }
  if (!Number.isFinite(input.kFactor) || input.kFactor < 0 || input.kFactor > 1) {
    throw new Error("K-factor must be between 0 and 1");
  }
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

export function calculateBendDeduction(
  outsideSetback1: number,
  outsideSetback2: number,
  bendAllowance: number
): number {
  for (const [name, value] of [["Outside setback 1", outsideSetback1], ["Outside setback 2", outsideSetback2], ["Bend allowance", bendAllowance]] as const) {
    if (!Number.isFinite(value) || value < 0) throw new Error(`${name} must be a non-negative finite number`);
  }
  return outsideSetback1 + outsideSetback2 - bendAllowance;
}
