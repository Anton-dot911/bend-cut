import { validateProcessProfile, type SheetMetalProcessProfile } from "./process-profile";

export const PROFILE_TRANSFER_FORMAT = "bend-cut-process-profiles";
export const PROFILE_TRANSFER_VERSION = 1;

export interface ProcessProfileExport {
  format: typeof PROFILE_TRANSFER_FORMAT;
  version: typeof PROFILE_TRANSFER_VERSION;
  exportedAt: string;
  profiles: SheetMetalProcessProfile[];
}

export interface ProcessProfileImportResult {
  profiles: SheetMetalProcessProfile[];
  exportedAt: string;
}

export function createProcessProfileExport(
  profiles: SheetMetalProcessProfile[],
  exportedAt = new Date().toISOString()
): ProcessProfileExport {
  const ids = new Set<string>();
  for (const profile of profiles) {
    const validation = validateProcessProfile(profile);
    if (!validation.valid) throw new Error(`Cannot export invalid profile "${profile.id}": ${validation.errors.join("; ")}`);
    if (ids.has(profile.id)) throw new Error(`Duplicate profile id "${profile.id}" in export data`);
    ids.add(profile.id);
  }
  if (!Number.isFinite(Date.parse(exportedAt))) throw new Error("Export date must be a valid date string");
  return {
    format: PROFILE_TRANSFER_FORMAT,
    version: PROFILE_TRANSFER_VERSION,
    exportedAt,
    profiles: profiles.map(profile => structuredClone(profile))
  };
}

/** Parse and validate a complete export before the caller writes any records. */
export function parseProcessProfileImport(json: string): ProcessProfileImportResult {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    throw new Error("File is not valid JSON");
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Import file must contain a JSON object");
  }
  const data = value as Record<string, unknown>;
  if (data.format !== PROFILE_TRANSFER_FORMAT) throw new Error("This is not a Bend-Cut process-profile export");
  if (data.version !== PROFILE_TRANSFER_VERSION) throw new Error(`Unsupported process-profile export version: ${String(data.version)}`);
  if (typeof data.exportedAt !== "string" || !Number.isFinite(Date.parse(data.exportedAt))) {
    throw new Error("Export date is missing or invalid");
  }
  if (!Array.isArray(data.profiles)) throw new Error("Export file must contain a profiles array");

  const profiles: SheetMetalProcessProfile[] = [];
  const ids = new Set<string>();
  for (const [index, item] of data.profiles.entries()) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new Error(`Profile at index ${index} must be an object`);
    }
    const profile = item as SheetMetalProcessProfile;
    const validation = validateProcessProfile(profile);
    if (!validation.valid) {
      throw new Error(`Profile at index ${index} is invalid: ${validation.errors.join("; ")}`);
    }
    if (ids.has(profile.id)) throw new Error(`Duplicate profile id "${profile.id}" in import file`);
    ids.add(profile.id);
    profiles.push(structuredClone(profile));
  }
  return { profiles, exportedAt: data.exportedAt };
}
