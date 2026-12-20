import { describe, expect, it } from "vitest";
import { createProcessProfileExport, parseProcessProfileImport } from "./process-profile-transfer";
import type { SheetMetalProcessProfile } from "./process-profile";

const profile: SheetMetalProcessProfile = {
  id: "steel-1.2-air",
  name: "Steel 1.2 air bend",
  material: { name: "Steel", grade: "DC01" },
  thickness: 1.2,
  tooling: { punchId: "P1", dieId: "V8" },
  formingMethod: "air_bending",
  insideRadius: 1.2,
  kFactor: 0.34,
  parameterSource: "calibrated",
  status: "provisional",
  calibration: { calibratedAt: "2026-12-20T10:00:00.000Z", measuredFlatLength: 98.2, sampleCount: 1, notes: "Test coupon" }
};

describe("process profile transfer", () => {
  it("round-trips profiles and preserves calibration metadata", () => {
    const exported = createProcessProfileExport([profile], "2026-12-20T12:00:00.000Z");
    expect(parseProcessProfileImport(JSON.stringify(exported))).toEqual({
      profiles: [profile],
      exportedAt: "2026-12-20T12:00:00.000Z"
    });
  });

  it("rejects malformed JSON, unknown format and unsupported versions", () => {
    expect(() => parseProcessProfileImport("{")).toThrow(/valid JSON/);
    expect(() => parseProcessProfileImport(JSON.stringify({ format: "other", version: 1, exportedAt: "2026-12-20", profiles: [] }))).toThrow(/not a Bend-Cut/);
    expect(() => parseProcessProfileImport(JSON.stringify({ format: "bend-cut-process-profiles", version: 2, exportedAt: "2026-12-20", profiles: [] }))).toThrow(/Unsupported/);
  });

  it("rejects invalid profiles and duplicate IDs before import", () => {
    const invalid = { ...profile, kFactor: 1.4 };
    expect(() => parseProcessProfileImport(JSON.stringify({
      format: "bend-cut-process-profiles", version: 1, exportedAt: "2026-12-20", profiles: [invalid]
    }))).toThrow(/invalid/);
    expect(() => parseProcessProfileImport(JSON.stringify({
      format: "bend-cut-process-profiles", version: 1, exportedAt: "2026-12-20", profiles: [profile, profile]
    }))).toThrow(/Duplicate profile id/);
  });

  it("rejects duplicate IDs and invalid profiles during export", () => {
    expect(() => createProcessProfileExport([profile, profile])).toThrow(/Duplicate profile id/);
    expect(() => createProcessProfileExport([{ ...profile, thickness: 0 }])).toThrow(/Cannot export invalid profile/);
  });
});
