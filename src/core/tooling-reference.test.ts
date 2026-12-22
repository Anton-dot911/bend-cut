import { describe, expect, it } from "vitest";
import type { ToolingItem } from "./tooling-item";
import { resolveToolingReference } from "./tooling-reference";

const catalog: ToolingItem[] = [
  { id: "P-01", kind: "punch", name: "Standard punch", manufacturer: "Acme" },
  { id: "V-12", kind: "die", name: "V die 12" }
];

describe("resolveToolingReference", () => {
  it("resolves a known reference of the expected kind", () => {
    expect(resolveToolingReference("P-01", "punch", catalog)).toEqual({ status: "found", item: catalog[0] });
  });
  it("reports an unknown ID without changing it", () => {
    expect(resolveToolingReference("LEGACY-7", "punch", catalog)).toEqual({ status: "missing" });
  });
  it("detects a reference whose catalog kind does not match", () => {
    expect(resolveToolingReference("V-12", "punch", catalog)).toEqual({ status: "wrong-kind", item: catalog[1] });
  });
  it("reports an empty identifier separately", () => {
    expect(resolveToolingReference("  ", "die", catalog)).toEqual({ status: "empty" });
  });
});
