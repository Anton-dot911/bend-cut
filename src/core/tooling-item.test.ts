import { describe, expect, it } from "vitest";
import { validateToolingItem, type ToolingItem } from "./tooling-item";

const punch: ToolingItem = {
  id: "P-01",
  kind: "punch",
  name: "Standard punch",
  geometry: { noseRadius: 1, includedAngleDeg: 88 }
};

describe("tooling item validation", () => {
  it("accepts a punch with optional descriptive geometry", () => {
    expect(validateToolingItem(punch)).toEqual({ valid: true, errors: [] });
  });

  it("accepts a die with opening and shoulder radius", () => {
    expect(validateToolingItem({
      id: "V12",
      kind: "die",
      name: "V-die 12",
      geometry: { openingWidth: 12, shoulderRadius: 1.5, includedAngleDeg: 85 }
    }).valid).toBe(true);
  });

  it("requires a stable identifier, kind, and name", () => {
    expect(validateToolingItem({ ...punch, id: " " }).valid).toBe(false);
    expect(validateToolingItem({ ...punch, name: "" }).valid).toBe(false);
    expect(validateToolingItem({ ...punch, kind: "roller" as ToolingItem["kind"] }).valid).toBe(false);
  });

  it("rejects invalid optional geometry without inventing defaults", () => {
    expect(validateToolingItem({ ...punch, geometry: { noseRadius: 0 } }).valid).toBe(false);
    expect(validateToolingItem({ ...punch, geometry: { includedAngleDeg: 180 } }).valid).toBe(false);
    expect(validateToolingItem({ ...punch, geometry: { openingWidth: Number.NaN } }).valid).toBe(false);
  });

  it("allows geometry to remain unknown", () => {
    expect(validateToolingItem({ id: "D-01", kind: "die", name: "Unknown die" }).valid).toBe(true);
  });
});
