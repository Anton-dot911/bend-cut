import { describe, expect, it } from "vitest";
import { buildSteppedPerimeter } from "./perimeter-stepped";
import type { PerimeterBandTrims } from "./perimeter-stepped";
import type { PerimeterChainInput } from "../core/perimeter-chain";
import { buildDrawingDocumentV3 } from "./document";

const bend = { insideRadius: 1, kFactor: 0.5, angleDeg: 90, direction: "up" as const, straightLength: 20 };
const base = (): PerimeterChainInput => ({ thickness: 1, baseWidth: 100, baseHeight: 60,
  edges: { bottom: { bends: [] }, top: { bends: [] }, left: { bends: [] }, right: { bends: [] } } });
const empty = (): PerimeterBandTrims => ({ bottom: [], top: [], left: [], right: [] });
const trim = (startTrim: number, endTrim: number) => ({ startTrim, endTrim });
const ba = Math.PI * 0.75;
describe("stepped perimeter", () => {
  it("creates a closed exact rectangle without bends", () => {
    const result = buildSteppedPerimeter(base(), empty());
    expect(result.contourSet.contours[0].segments).toHaveLength(4);
    expect(result.area).toBe(6000);
    expect(result.bendAxes).toEqual([]);
  });
  it("develops four trimmed edges and a valid V3 cutting document", () => {
    const input = base(), trims = empty();
    for (const edge of ["bottom", "right", "top", "left"] as const) {
      input.edges[edge].bends = [bend]; trims[edge] = [trim(1, 1), trim(1, 1)];
    }
    const result = buildSteppedPerimeter(input, trims);
    expect(result.width).toBeCloseTo(140 + 2 * ba, 10);
    expect(result.height).toBeCloseTo(100 + 2 * ba, 10);
    expect(result.area).toBeCloseTo(6000 + 312 * (20 + ba), 8);
    expect(result.bendAxes).toHaveLength(4);
    const document = buildDrawingDocumentV3(result.contourSet);
    expect(document.schemaVersion).toBe(3);
    expect(document.drawingEntities).toEqual([]);
  });
  it("supports changing spans and reversed bends on one edge", () => {
    const input = base(), trims = empty();
    input.edges.bottom.bends = [bend, { ...bend, direction: "down", straightLength: 10 }];
    trims.bottom = [trim(2, 3), trim(4, 5), trim(6, 7), trim(8, 9)];
    const result = buildSteppedPerimeter(input, trims);
    expect(result.area).toBeCloseTo(6000 + 95 * ba + 91 * 20 + 87 * ba + 83 * 10, 8);
    expect(result.bendAxes[1].direction).toBe("down");
    expect(result.bendAxes[1].start.x).toBe(6);
    expect(result.bendAxes[1].end.x).toBe(93);
    expect(result.bendAxes[1].start.y).toBeCloseTo(-20 - 1.5 * ba, 10);
    const lines = result.contourSet.contours[0].segments;
    const signedArea = lines.reduce((sum, line) => {
      if (line.kind !== "line") throw new Error("Expected line");
      return sum + line.start.x * line.end.y - line.end.x * line.start.y;
    }, 0) / 2;
    expect(signedArea).toBeCloseTo(result.area, 8);
  });
  it("rejects missing corner clearance, consumed and disconnected bands", () => {
    const input = base(), trims = empty();
    input.edges.bottom.bends = [bend]; input.edges.right.bends = [bend];
    trims.bottom = [trim(0, 0), trim(0, 0)]; trims.right = [trim(0, 0), trim(0, 0)];
    expect(() => buildSteppedPerimeter(input, trims)).toThrow(/corner/);
    input.edges.right.bends = []; trims.right = [];
    trims.bottom = [trim(0, 100), trim(0, 0)];
    expect(() => buildSteppedPerimeter(input, trims)).toThrow(/exhausted/);
    trims.bottom = [trim(0, 60), trim(60, 0)];
    expect(() => buildSteppedPerimeter(input, trims)).toThrow(/positive span/);
  });
});
