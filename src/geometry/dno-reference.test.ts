import { describe, expect, it } from "vitest";
import { normalizePerimeter } from "../core/perimeter-normalization";
import type { FormedPerimeterInput } from "../core/perimeter-normalization";
import { buildSteppedPerimeter } from "./perimeter-stepped";
import { buildFormedPerimeterSections } from "./formed-perimeter";
import { buildPerimeterCutoutDocument } from "./perimeter-cutouts";
import { serializeCuttingDxf } from "./cutting-dxf";

// Partial A-A benchmark only. X=997.60 and end flanges=20 are interpreted
// as outside-sharp dimensions; Y=60 is synthetic, not the drawing's Y.
function fixture(thickness: number, insideRadius: number, kFactor: number): FormedPerimeterInput {
  const flange = () => ({
    insideRadius, kFactor, angleDeg: 90, direction: "down" as const,
    segment: { length: 20, start: "outside-sharp" as const, end: "tangent" as const }
  });
  return { thickness,
    baseWidth: { length: 997.60, start: "outside-sharp", end: "outside-sharp" },
    baseHeight: { length: 60, start: "tangent", end: "tangent" },
    edges: { left: { bends: [flange()] }, right: { bends: [flange()] }, bottom: { bends: [] }, top: { bends: [] } }
  };
}
const trims = { left: [{ startTrim: 0, endTrim: 0 }, { startTrim: 0, endTrim: 0 }],
  right: [{ startTrim: 0, endTrim: 0 }, { startTrim: 0, endTrim: 0 }], bottom: [], top: [] };
describe("Дно: partial A-A dimensional benchmark", () => {
  it.each([
    [1.5, 1.5, 0.22, 1031.3491145560693],
    [1.2, 1.2, 0.35, 1033.0893800988154]
  ])("preserves nominal formed X for t=%s R=%s K=%s", (t, r, k, expected) => {
    const input = normalizePerimeter(fixture(t, r, k));
    const flat = buildSteppedPerimeter(input, trims);
    expect(flat.width).toBeCloseTo(expected, 8);
    const [section] = buildFormedPerimeterSections(input, trims);
    expect(section.bounds.maxX - section.bounds.minX).toBeCloseTo(997.6, 8);
    const { document } = buildPerimeterCutoutDocument(flat, []);
    expect(serializeCuttingDxf(document)).toContain("AC1015");
    expect(flat.bendAxes).toHaveLength(2);
  });
  it("matches the reference flat X at its displayed precision under the stated assumption", () => {
    const flat = buildSteppedPerimeter(normalizePerimeter(fixture(1.5, 1.5, 0.22)), trims);
    expect(flat.width.toFixed(2)).toBe("1031.35");
  });
});
