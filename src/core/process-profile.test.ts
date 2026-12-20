import { describe, expect, it } from "vitest";
import { selectProcessProfile, validateProcessProfile, type SheetMetalProcessProfile } from "./process-profile";

const profile: SheetMetalProcessProfile = {
  id: "mild-steel-1.2-airbend-v1",
  name: "Mild steel 1.2 mm — air bending",
  material: { name: "Mild steel", grade: "DC01" },
  thickness: 1.2,
  tooling: { punchId: "P-12", dieId: "V-8" },
  formingMethod: "air_bending",
  insideRadius: 1.2,
  kFactor: 0.35,
  parameterSource: "calibrated",
  status: "provisional",
  calibration: { calibratedAt: "2026-12-19", measuredFlatLength: 120, sampleCount: 3 }
};

describe("validateProcessProfile", () => {
  it("accepts a complete calibrated profile", () => {
    expect(validateProcessProfile(profile)).toEqual({ valid: true, errors: [] });
  });
  it("rejects invalid engineering parameters", () => {
    const result = validateProcessProfile({ ...profile, thickness: 0, insideRadius: -1, kFactor: 1.2 });
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Thickness must be a positive finite number");
    expect(result.errors).toContain("Inside radius must be a positive finite number");
    expect(result.errors).toContain("K-factor must be between 0 and 1");
  });
  it("requires metadata for calibrated parameters", () => {
    const result = validateProcessProfile({ ...profile, calibration: undefined });
    expect(result.errors).toContain("A calibrated parameter source requires calibration metadata");
  });
  it("allows manual parameters without calibration metadata", () => {
    expect(validateProcessProfile({ ...profile, parameterSource: "manual", calibration: undefined }).valid).toBe(true);
  });
});

describe("selectProcessProfile", () => {
  it("returns the exact explicitly selected profile", () => {
    expect(selectProcessProfile([profile], profile.id)).toBe(profile);
  });
  it("rejects missing and duplicate ids", () => {
    expect(() => selectProcessProfile([profile], "missing")).toThrow("was not found");
    expect(() => selectProcessProfile([profile, profile], profile.id)).toThrow("is not unique");
  });
  it("rejects invalid selected profiles", () => {
    expect(() => selectProcessProfile([{ ...profile, kFactor: 2 }], profile.id)).toThrow("Selected process profile is invalid");
  });
});
