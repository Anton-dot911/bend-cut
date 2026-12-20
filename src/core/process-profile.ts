/**
 * Explicit, auditable process profiles for sheet-metal bend calculations.
 * Profiles are user-selected; no parameters are inferred from material names.
 */
export type FormingMethod = "air_bending" | "bottoming" | "coining" | "other";
export type ParameterSource = "manual" | "reference" | "calibrated";
export type ProfileStatus = "draft" | "provisional" | "validated";

export interface CalibrationRecord {
  calibratedAt: string;
  measuredFlatLength: number;
  sampleCount: number;
  notes?: string;
}

export interface SheetMetalProcessProfile {
  id: string;
  name: string;
  material: { name: string; grade?: string };
  /** All linear dimensions use one consistent unit, normally mm. */
  thickness: number;
  tooling: { punchId: string; dieId: string };
  formingMethod: FormingMethod;
  insideRadius: number;
  kFactor: number;
  parameterSource: ParameterSource;
  status: ProfileStatus;
  calibration?: CalibrationRecord;
  notes?: string;
}

export interface ProcessProfileValidation {
  valid: boolean;
  errors: string[];
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isPositiveFinite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

/** Validates a profile without modifying it or assigning defaults. */
export function validateProcessProfile(
  profile: SheetMetalProcessProfile
): ProcessProfileValidation {
  const errors: string[] = [];

  if (!isNonEmptyString(profile.id)) errors.push("Profile id is required");
  if (!isNonEmptyString(profile.name)) errors.push("Profile name is required");
  if (!profile.material || !isNonEmptyString(profile.material.name)) errors.push("Material name is required");
  if (!isPositiveFinite(profile.thickness)) errors.push("Thickness must be a positive finite number");
  if (!profile.tooling || !isNonEmptyString(profile.tooling.punchId)) errors.push("Punch identifier is required");
  if (!profile.tooling || !isNonEmptyString(profile.tooling.dieId)) errors.push("Die identifier is required");
  if (!["air_bending", "bottoming", "coining", "other"].includes(profile.formingMethod)) errors.push("Forming method is invalid");
  if (!isPositiveFinite(profile.insideRadius)) errors.push("Inside radius must be a positive finite number");
  if (!Number.isFinite(profile.kFactor) || profile.kFactor < 0 || profile.kFactor > 1) errors.push("K-factor must be between 0 and 1");
  if (!["manual", "reference", "calibrated"].includes(profile.parameterSource)) errors.push("Parameter source is invalid");
  if (!["draft", "provisional", "validated"].includes(profile.status)) errors.push("Profile status is invalid");

  if (profile.calibration) {
    const record = profile.calibration;
    if (!isNonEmptyString(record.calibratedAt) || !Number.isFinite(Date.parse(record.calibratedAt))) errors.push("Calibration date must be a valid date string");
    if (!isPositiveFinite(record.measuredFlatLength)) errors.push("Calibration measured flat length must be positive and finite");
    if (!Number.isInteger(record.sampleCount) || record.sampleCount < 1) errors.push("Calibration sample count must be a positive integer");
  }
  if (profile.parameterSource === "calibrated" && !profile.calibration) {
    errors.push("A calibrated parameter source requires calibration metadata");
  }
  return { valid: errors.length === 0, errors };
}

/** Exact-ID selection only; never silently matches approximate process data. */
export function selectProcessProfile(
  profiles: SheetMetalProcessProfile[],
  profileId: string
): SheetMetalProcessProfile {
  const matches = profiles.filter((profile) => profile.id === profileId);
  if (matches.length !== 1) {
    throw new Error(matches.length === 0
      ? `Process profile "${profileId}" was not found`
      : `Process profile id "${profileId}" is not unique`);
  }
  const validation = validateProcessProfile(matches[0]);
  if (!validation.valid) throw new Error(`Selected process profile is invalid: ${validation.errors.join("; ")}`);
  return matches[0];
}
