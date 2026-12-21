/** Reusable workshop tooling references. Geometry is descriptive only in v1. */
export type ToolingKind = "punch" | "die";

export interface ToolingItem {
  /** Stable workshop identifier, e.g. P-01 or V12-88. */
  id: string;
  kind: ToolingKind;
  name: string;
  manufacturer?: string;
  model?: string;
  geometry?: {
    /** Punch nose radius, mm. */
    noseRadius?: number;
    /** Punch or die included angle, degrees. */
    includedAngleDeg?: number;
    /** Die opening width, mm. */
    openingWidth?: number;
    /** Die shoulder radius, mm. */
    shoulderRadius?: number;
  };
  notes?: string;
}

export interface ToolingValidation {
  valid: boolean;
  errors: string[];
}

function nonEmpty(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function optionalPositive(value: unknown, label: string, errors: string[]) {
  if (value !== undefined && (typeof value !== "number" || !Number.isFinite(value) || value <= 0)) {
    errors.push(`${label} must be a positive finite number`);
  }
}

/** Validates reference data; never infers geometry from an identifier or name. */
export function validateToolingItem(item: ToolingItem): ToolingValidation {
  const errors: string[] = [];
  if (!nonEmpty(item.id)) errors.push("Tooling identifier is required");
  if (item.kind !== "punch" && item.kind !== "die") errors.push("Tooling kind must be punch or die");
  if (!nonEmpty(item.name)) errors.push("Tooling name is required");

  if (item.geometry) {
    optionalPositive(item.geometry.noseRadius, "Punch nose radius", errors);
    optionalPositive(item.geometry.openingWidth, "Die opening width", errors);
    optionalPositive(item.geometry.shoulderRadius, "Die shoulder radius", errors);
    const angle = item.geometry.includedAngleDeg;
    if (angle !== undefined && (
      typeof angle !== "number" || !Number.isFinite(angle) || angle <= 0 || angle >= 180
    )) errors.push("Included angle must be greater than 0 and less than 180 degrees");
  }
  return { valid: errors.length === 0, errors };
}
