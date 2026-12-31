import { describe, expect, it } from "vitest";
import { developEdgeChain, developPerimeterChains } from "./perimeter-chain";
const bend = { insideRadius: 1.5, kFactor: 0.22, angleDeg: 90, direction: "down" as const, straightLength: 20 };
describe("perimeter chains", () => {
  it("develops successive opposite bends without subtracting material", () => {
    const result = developEdgeChain(1.5, { bends: [bend, { ...bend, direction: "up", straightLength: 10 }] });
    const ba = Math.PI / 2 * 1.83;
    expect(result.extension).toBeCloseTo(30 + 2 * ba, 10);
    expect(result.zones[1].start).toBeCloseTo(20 + ba, 10);
    expect(result.zones[1].direction).toBe("up");
  });
  it("keeps independent axes", () => {
    const empty = { bends: [] };
    const result = developPerimeterChains({ thickness: 1.5, baseWidth: 100, baseHeight: 60, edges: { left: { bends: [bend] }, right: empty, top: empty, bottom: empty } });
    expect(result.width).toBeCloseTo(120 + Math.PI / 2 * 1.83, 10);
    expect(result.height).toBe(60);
  });
  it("rejects invalid dimensions and angles", () => {
    expect(() => developEdgeChain(1.5, { bends: [{ ...bend, straightLength: 0 }] })).toThrow();
    expect(() => developEdgeChain(1.5, { bends: [{ ...bend, angleDeg: 180 }] })).toThrow();
    expect(() => developEdgeChain(NaN, { bends: [] })).toThrow();
  });
});
