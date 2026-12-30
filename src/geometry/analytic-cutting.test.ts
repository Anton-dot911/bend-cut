import { describe, expect, it } from "vitest";
import { buildAnalyticCuttingGeometryV1, validateAnalyticCuttingGeometryV1 } from "./analytic-cutting";
import type { AnalyticCuttingSegment } from "./analytic-cutting";
import type { AnalyticContour, AnalyticContourSegment, AnalyticContourSet } from "./analytic-contours";
import type { CircularHole } from "./curves";

const line = (id: string, x1: number, y1: number, x2: number, y2: number): AnalyticContourSegment =>
  ({ id, kind: "line", start: { x: x1, y: y1 }, end: { x: x2, y: y2 } });
const rectangle = (id: string, role: "outer" | "inner", x: number, y: number, w: number, h: number): AnalyticContour => ({
  id, role, segments: [
    line(id + "-1", x, y, x + w, y),
    line(id + "-2", x + w, y, x + w, y + h),
    line(id + "-3", x + w, y + h, x, y + h),
    line(id + "-4", x, y + h, x, y)
  ]
});
const source: AnalyticContourSet = {
  schemaVersion: 1, id: "part-source", unit: "mm",
  contours: [rectangle("outer", "outer", 0, 0, 100, 80), rectangle("opening", "inner", 10, 10, 20, 20)]
};
const holes: CircularHole[] = [
  { id: "hole-1", kind: "circle-hole", center: { x: 60, y: 40 }, radius: 5 }
];

describe("AnalyticCuttingGeometryV1", () => {
  it("builds an exact nominal projection and retains circle entities", () => {
    const geometry = buildAnalyticCuttingGeometryV1(source, holes);
    expect(geometry.units).toBe("mm");
    expect(geometry.geometryKind).toBe("nominal");
    expect(geometry.contours[0].segments[0]).toMatchObject({
      kind: "LINE", sourceSegmentId: "outer-1", start: { x: 0, y: 0 }, end: { x: 100, y: 0 }
    });
    expect(geometry.circles).toEqual([{
      id: "cut:part-source:hole-1", sourceCircleId: "hole-1",
      center: { x: 60, y: 40 }, radius: 5
    }]);
    expect(validateAnalyticCuttingGeometryV1(geometry, source, holes).valid).toBe(true);
  });

  it("preserves arc parameters and direction without tessellation", () => {
    const rounded: AnalyticContourSet = {
      schemaVersion: 1, id: "rounded-source", unit: "mm",
      contours: [{
        id: "outer", role: "outer", segments: [
          line("l1", 0, 0, 10, 0),
          { id: "a1", kind: "arc", center: { x: 10, y: 10 }, radius: 10,
            startAngleDeg: 270, endAngleDeg: 0, direction: "ccw" },
          line("l2", 20, 10, 0, 10),
          line("l3", 0, 10, 0, 0)
        ]
      }]
    };
    const geometry = buildAnalyticCuttingGeometryV1(rounded);
    expect(geometry.contours[0].segments[1]).toMatchObject({
      kind: "ARC", center: { x: 10, y: 10 }, radius: 10,
      startAngleDeg: 270, endAngleDeg: 0, direction: "ccw"
    });
    expect(validateAnalyticCuttingGeometryV1(geometry, rounded).valid).toBe(true);
  });

  it("rejects altered, reordered, missing, or additional source entities", () => {
    const geometry = buildAnalyticCuttingGeometryV1(source, holes);
    const changed = structuredClone(geometry);
    (changed.contours[0].segments[0] as Extract<AnalyticCuttingSegment, { kind: "LINE" }>).end.x += 0.001;
    expect(validateAnalyticCuttingGeometryV1(changed, source, holes).valid).toBe(false);
    const reordered = structuredClone(geometry);
    reordered.contours[0].segments.reverse();
    expect(validateAnalyticCuttingGeometryV1(reordered, source, holes).valid).toBe(false);
    const missing = structuredClone(geometry);
    missing.contours.pop();
    expect(validateAnalyticCuttingGeometryV1(missing, source, holes).valid).toBe(false);
    const extra = structuredClone(geometry);
    extra.circles.push({ ...extra.circles[0], id: "extra", sourceCircleId: "extra-source" });
    expect(validateAnalyticCuttingGeometryV1(extra, source, holes).valid).toBe(false);
  });

  it("rejects changed schema, units, role, and invalid source topology", () => {
    const geometry = buildAnalyticCuttingGeometryV1(source);
    expect(validateAnalyticCuttingGeometryV1({ ...geometry, units: "inch" } as never, source).valid).toBe(false);
    expect(validateAnalyticCuttingGeometryV1({ ...geometry, schemaVersion: 2 } as never, source).valid).toBe(false);
    const roleChanged = structuredClone(geometry);
    roleChanged.contours[0].role = "inner";
    expect(validateAnalyticCuttingGeometryV1(roleChanged, source).valid).toBe(false);
    expect(() => buildAnalyticCuttingGeometryV1({
      ...source, contours: [source.contours[0], rectangle("outside", "inner", 120, 0, 10, 10)]
    })).toThrow(/topology/i);
  });

  it("rejects drawing-only or unknown fields in the cutting payload", () => {\n    const geometry = buildAnalyticCuttingGeometryV1(source);\n    const withAnnotation = structuredClone(geometry) as typeof geometry & { dimensions?: unknown[] };\n    withAnnotation.dimensions = [];\n    expect(validateAnalyticCuttingGeometryV1(withAnnotation, source).valid).toBe(false);\n    const withSegmentNote = structuredClone(geometry) as typeof geometry;\n    (withSegmentNote.contours[0].segments[0] as unknown as Record<string, unknown>).note = "not cutting geometry";\n    expect(validateAnalyticCuttingGeometryV1(withSegmentNote, source).valid).toBe(false);\n  });\n\n  it("does not mutate source geometry", () => {
    const original = structuredClone(source);
    buildAnalyticCuttingGeometryV1(source, holes);
    expect(source).toEqual(original);
  });
});
