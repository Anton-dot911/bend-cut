import { describe, expect, it } from "vitest";
import { createToolingExport, parseToolingImport } from "./tooling-transfer";
import type { ToolingItem } from "./tooling-item";

const items: ToolingItem[] = [
  { id: "P-01", kind: "punch", name: "Punch", geometry: { noseRadius: 1, includedAngleDeg: 88 } },
  { id: "V12", kind: "die", name: "Die", geometry: { openingWidth: 12 } }
];

describe("tooling catalog transfer", () => {
  it("round-trips versioned tooling data", () => {
    const exported = createToolingExport(items, "2026-12-21T10:00:00.000Z");
    expect(parseToolingImport(JSON.stringify(exported))).toEqual({ items, exportedAt: exported.exportedAt });
  });
  it("rejects an unknown format or version", () => {
    expect(() => parseToolingImport(JSON.stringify({ format: "other", version: 1, exportedAt: new Date().toISOString(), items }))).toThrow(/not a Bend-Cut/);
    expect(() => parseToolingImport(JSON.stringify({ format: "bend-cut-tooling", version: 2, exportedAt: new Date().toISOString(), items }))).toThrow(/Unsupported/);
  });
  it("rejects invalid items and duplicate IDs before import", () => {
    const base = { format: "bend-cut-tooling", version: 1, exportedAt: new Date().toISOString() };
    expect(() => parseToolingImport(JSON.stringify({ ...base, items: [{ ...items[0], name: "" }] }))).toThrow(/invalid/);
    expect(() => parseToolingImport(JSON.stringify({ ...base, items: [items[0], items[0]] }))).toThrow(/Duplicate/);
  });
  it("rejects malformed JSON and invalid export data", () => {
    expect(() => parseToolingImport("{")).toThrow(/valid JSON/);
    expect(() => createToolingExport([{ ...items[0], id: " " }])).toThrow(/invalid tooling/);
  });
});
