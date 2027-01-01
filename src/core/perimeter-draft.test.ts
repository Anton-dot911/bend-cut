import { describe, expect, it } from "vitest";
import { createBendDraft, createPerimeterDraft, parseDecimal, parsePerimeterDraft } from "./perimeter-draft";
import { normalizePerimeter } from "./perimeter-normalization";
import { buildSteppedPerimeter } from "../geometry/perimeter-stepped";
describe("perimeter input draft", () => {
  it("accepts Ukrainian decimal comma without accepting empty or non-decimal input", () => {
    expect(parseDecimal("1,2", "t")).toBe(1.2);
    expect(parseDecimal("0", "trim")).toBe(0);
    for (const bad of ["", " ", "0x10", "NaN", "1,2.3", "Infinity"]) {
      expect(() => parseDecimal(bad, "t")).toThrow();
    }
  });
  it("projects the manually entered base and edge chain through the real geometry", () => {
    const draft = createPerimeterDraft();
    draft.thickness = "1,2";
    draft.baseWidth = { length: "102,4", start: "outside-sharp", end: "tangent" };
    draft.edges.left.push(createBendDraft());
    draft.edges.left[0].segment = { length: "22,4", start: "outside-sharp", end: "tangent" };
    draft.edges.left[0].bendTrim = { startTrim: "2", endTrim: "3" };
    const { formed, trims } = parsePerimeterDraft(draft);
    const normalized = normalizePerimeter(formed);
    expect(normalized.baseWidth).toBeCloseTo(100, 10);
    const result = buildSteppedPerimeter(normalized, trims);
    expect(result.width).toBeCloseTo(120 + Math.PI / 2 * 1.62, 10);
    expect(result.bendAxes[0].start.y).toBe(58);
    expect(result.bendAxes[0].end.y).toBe(3);
    expect(draft.baseWidth.length).toBe("102,4");
  });
  it("does not silently change an empty trim into zero", () => {
    const draft = createPerimeterDraft();
    draft.edges.left.push(createBendDraft());
    draft.edges.left[0].bendTrim.startTrim = "";
    expect(() => parsePerimeterDraft(draft)).toThrow();
  });
});
