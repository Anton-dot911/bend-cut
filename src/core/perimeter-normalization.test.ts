import { describe, expect, it } from "vitest";
import { developFormedPerimeter, normalizeSegment, normalizeEdgeChain } from "./perimeter-normalization";
import type { FormedPerimeterInput, FormedBend } from "./perimeter-normalization";

const original: FormedBend = { insideRadius: 1.5, kFactor: 0.22, angleDeg: 90, direction: "up" };
describe("formed perimeter normalization", () => {
  it("normalizes outside and inside sharp ends of a reversing chain", () => {
    const chain = normalizeEdgeChain(1.5, { bends: [
      { ...original, segment: { length: 20, start: "outside-sharp", end: "inside-sharp" } },
      { ...original, direction: "down", segment: { length: 10, start: "inside-sharp", end: "tangent" } }
    ] });
    expect(chain.bends[0].straightLength).toBeCloseTo(15.5, 10);
    expect(chain.bends[1].straightLength).toBeCloseTo(8.5, 10);
    expect(chain.bends[1].direction).toBe("down");
  });
  it("uses independent setbacks for unequal radii and angles", () => {
    expect(normalizeSegment(1.5, { length: 30, start: "outside-sharp", end: "inside-sharp" },
      original, { ...original, insideRadius: 2, angleDeg: 60 })).toBeCloseTo(27 - 2 / Math.sqrt(3), 10);
  });
  it("preserves formed dimensions across the original and modified material cases", () => {
    const make = (thickness: number, radius: number, kFactor: number): FormedPerimeterInput => ({
      thickness,
      baseWidth: { length: 100, start: "outside-sharp", end: "outside-sharp" },
      baseHeight: { length: 60, start: "tangent", end: "tangent" },
      edges: {
        left: { bends: [{ ...original, insideRadius: radius, kFactor, segment: { length: 20, start: "outside-sharp", end: "tangent" } }] },
        right: { bends: [{ ...original, direction: "down", insideRadius: radius, kFactor, segment: { length: 20, start: "outside-sharp", end: "tangent" } }] },
        bottom: { bends: [] }, top: { bends: [] }
      }
    });
    const old = developFormedPerimeter(make(1.5, 1.5, 0.22));
    const updated = developFormedPerimeter(make(1.2, 1.2, 0.35));
    expect(old.normalized.baseWidth).toBeCloseTo(94, 10);
    expect(updated.normalized.baseWidth).toBeCloseTo(95.2, 10);
    expect(old.developed.width).toBeCloseTo(128 + Math.PI * 1.83, 10);
    expect(updated.developed.width).toBeCloseTo(130.4 + Math.PI * 1.62, 10);
    expect(updated.developed.height).toBe(60);
  });
  it("rejects impossible lengths, ambiguous free-end references and invalid bends", () => {
    expect(() => normalizeSegment(1.5, { length: 2, start: "outside-sharp", end: "tangent" }, original)).toThrow();
    expect(() => normalizeSegment(1.5, { length: 20, start: "tangent", end: "outside-sharp" })).toThrow();
    expect(() => normalizeSegment(1.5, { length: 20, start: "tangent", end: "tangent" }, { ...original, kFactor: 2 })).toThrow();
    expect(() => normalizeSegment(0, { length: 20, start: "tangent", end: "tangent" })).toThrow();
  });
});
