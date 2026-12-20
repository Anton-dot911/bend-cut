import { describe, expect, it } from "vitest";
import { validateProcessProfile, type SheetMetalProcessProfile } from "../core/process-profile";

const sample: SheetMetalProcessProfile = {
  id: "steel-1.2",
  name: "Steel 1.2 mm",
  material: { name: "Steel" },
  thickness: 1.2,
  tooling: { punchId: "P1", dieId: "V8" },
  formingMethod: "air_bending",
  insideRadius: 1.2,
  kFactor: 0.34,
  parameterSource: "manual",
  status: "draft"
};

describe("profile persistence boundary", () => {
  it("accepts a valid profile before it is stored", () => {
    expect(validateProcessProfile(sample).valid).toBe(true);
  });

  it("rejects invalid profiles before persistence", () => {
    const invalid = { ...sample, kFactor: 1.5 };
    expect(validateProcessProfile(invalid).valid).toBe(false);
  });
});
