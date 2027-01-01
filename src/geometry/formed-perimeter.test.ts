import { describe, expect, it } from "vitest";
import { buildFormedPerimeterSections } from "./formed-perimeter";
import type { PerimeterChainInput } from "../core/perimeter-chain";
import type { PerimeterBandTrims } from "./perimeter-stepped";

const base = (): PerimeterChainInput => ({ thickness: 1.2, baseWidth: 100, baseHeight: 60,
  edges: { left: { bends: [] }, right: { bends: [] }, bottom: { bends: [] }, top: { bends: [] } } });
const empty = (): PerimeterBandTrims => ({ left: [], right: [], bottom: [], top: [] });
const bend = { insideRadius: 1.2, angleDeg: 90, kFactor: 0.35, direction: "up" as const, straightLength: 20 };
const zero = { startTrim: 0, endTrim: 0 };
describe("nominal formed sheet sections", () => {
  it("preserves actual thickness for an unbent base", () => {
    const [xz, yz] = buildFormedPerimeterSections(base(), empty());
    expect(xz.bounds).toEqual({ minX: 0, maxX: 100, minZ: -0.6, maxZ: 0.6 });
    expect(yz.bounds.maxX).toBe(60);
    expect(xz.curves).toHaveLength(4);
  });
  it("uses physical inside and outside radii independently of K", () => {
    const input = base(), trims = empty();
    input.edges.right.bends = [{ ...bend }]; trims.right = [zero, zero];
    const [xz] = buildFormedPerimeterSections(input, trims);
    const arcs = xz.curves.filter(c => c.kind === "arc");
    expect(arcs).toHaveLength(2);
    expect(arcs[0].radius).toBeCloseTo(1.2, 12);
    expect(arcs[1].radius).toBeCloseTo(2.4, 12);
    expect(xz.bounds.maxX).toBeCloseTo(102.4, 12);
    expect(xz.bounds.maxZ).toBeCloseTo(21.8, 12);
    input.edges.right.bends[0].kFactor = 0.22;
    expect(buildFormedPerimeterSections(input, trims)[0]).toEqual(xz);
  });
  it("handles opposing edges and reversed bends with signed rotations", () => {
    const input = base(), trims = empty();
    input.edges.left.bends = [{ ...bend, direction: "down" }, { ...bend, straightLength: 10 }];
    trims.left = [zero, zero, zero, zero];
    const [xz] = buildFormedPerimeterSections(input, trims);
    const arcs = xz.curves.filter(c => c.kind === "arc");
    expect(arcs[0].sweepRad).toBeCloseTo(Math.PI / 2, 12);
    expect(arcs[2].sweepRad).toBeCloseTo(-Math.PI / 2, 12);
    expect(xz.bounds.minX).toBeCloseTo(-13.6, 12);
    expect(xz.bounds.minZ).toBeCloseTo(-24.2, 12);
  });
  it("omits strips outside the central cut station without changing the base", () => {
    const input = base(), trims = empty();
    input.edges.right.bends = [{ ...bend }];
    trims.right = [{ startTrim: 35, endTrim: 0 }, { startTrim: 35, endTrim: 0 }];
    const [xz] = buildFormedPerimeterSections(input, trims);
    expect(xz.curves).toHaveLength(4);
    expect(xz.bounds.maxX).toBe(100);
  });
});
