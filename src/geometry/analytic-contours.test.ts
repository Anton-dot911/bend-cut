import { describe, expect, it } from "vitest";
import {
  analyticArcSweepDegrees, analyticSegmentEnd, analyticSegmentIntersections,
  analyticSegmentStart, validateAnalyticContour, validateAnalyticContourSet,
  type AnalyticContour, type AnalyticContourSegment
} from "./analytic-contours";

const line = (id: string, start: {x:number;y:number}, end: {x:number;y:number}): AnalyticContourSegment =>
  ({ id, kind: "line", start, end });
const arc = (id: string, center: {x:number;y:number}, radius: number, startAngleDeg: number, endAngleDeg: number, direction: "cw"|"ccw" = "ccw"): AnalyticContourSegment =>
  ({ id, kind: "arc", center, radius, startAngleDeg, endAngleDeg, direction });

describe("analytic contour segment primitives", () => {
  it("derives exact arc endpoints and directional sweep across zero degrees", () => {
    const quarter = arc("a", {x:0,y:0}, 10, 350, 10);
    expect(analyticArcSweepDegrees(quarter as Extract<AnalyticContourSegment,{kind:"arc"}>)).toBeCloseTo(20);
    expect(analyticSegmentStart(quarter).x).toBeCloseTo(10 * Math.cos(350 * Math.PI / 180));
    expect(analyticSegmentEnd(quarter).y).toBeCloseTo(10 * Math.sin(10 * Math.PI / 180));
  });

  it("accepts a closed contour made from four connected lines", () => {
    const contour: AnalyticContour = { id:"outer", role:"outer", segments:[
      line("l1",{x:0,y:0},{x:20,y:0}), line("l2",{x:20,y:0},{x:20,y:10}),
      line("l3",{x:20,y:10},{x:0,y:10}), line("l4",{x:0,y:10},{x:0,y:0})
    ]};
    expect(validateAnalyticContour(contour).valid).toBe(true);
  });

  it("accepts a quarter-circle arc connected to two lines", () => {
    const contour: AnalyticContour = { id:"rounded", role:"outer", segments:[
      line("l1",{x:0,y:0},{x:10,y:0}),
      arc("a1",{x:10,y:10},10,270,0,"ccw"),
      line("l2",{x:20,y:10},{x:0,y:10}),
      line("l3",{x:0,y:10},{x:0,y:0})
    ]};
    expect(validateAnalyticContour(contour).valid).toBe(true);
  });

  it("accepts endpoint gaps within tolerance without snapping source coordinates", () => {
    const contour: AnalyticContour = { id:"tol", role:"outer", segments:[
      line("l1",{x:0,y:0},{x:10,y:0}),
      line("l2",{x:10+5e-10,y:0},{x:10,y:10}),
      line("l3",{x:10,y:10},{x:0,y:10}),
      line("l4",{x:0,y:10},{x:0,y:0})
    ]};
    const original = structuredClone(contour);
    expect(validateAnalyticContour(contour).valid).toBe(true);
    expect(contour).toEqual(original);
    const rejected = structuredClone(contour);
    rejected.segments[1] = line("l2",{x:10+2e-9,y:0},{x:10,y:10});
    expect(validateAnalyticContour(rejected).valid).toBe(false);
  });

  it("rejects zero-length lines, zero-sweep arcs, invalid radii, and duplicate IDs", () => {
    const zeroLine: AnalyticContour = {id:"bad",role:"outer",segments:[
      line("same",{x:0,y:0},{x:0,y:0}), line("b",{x:0,y:0},{x:1,y:0})
    ]};
    expect(validateAnalyticContour(zeroLine).valid).toBe(false);
    const zeroArc: AnalyticContour = {id:"bad-arc",role:"outer",segments:[
      arc("a",{x:0,y:0},2,0,360), line("b",{x:2,y:0},{x:0,y:0})
    ]};
    expect(validateAnalyticContour(zeroArc).valid).toBe(false);
    const duplicate: AnalyticContour = {id:"dup",role:"outer",segments:[
      line("x",{x:0,y:0},{x:1,y:0}), line("x",{x:1,y:0},{x:0,y:0})
    ]};
    expect(validateAnalyticContour(duplicate).valid).toBe(false);
  });

  it("detects line-line, line-arc, and arc-arc intersections including tangency", () => {
    const horizontal = line("h",{x:-2,y:0},{x:2,y:0});
    const vertical = line("v",{x:0,y:-2},{x:0,y:2});
    expect(analyticSegmentIntersections(horizontal,vertical)).toHaveLength(1);
    const tangentLine = line("t",{x:-2,y:1},{x:2,y:1});
    const upperArc = arc("a",{x:0,y:0},1,0,180);
    expect(analyticSegmentIntersections(tangentLine,upperArc)).toHaveLength(1);
    const arcA = arc("aa",{x:0,y:0},2,0,180);
    const arcB = arc("ab",{x:2,y:0},2,0,180);
    expect(analyticSegmentIntersections(arcA,arcB).length).toBeGreaterThan(0);
  });

  it("rejects non-adjacent self-intersections and adjacent overlap beyond the shared endpoint", () => {
    const bowTie: AnalyticContour = {id:"bow",role:"outer",segments:[
      line("a",{x:0,y:0},{x:10,y:10}), line("b",{x:10,y:10},{x:0,y:10}),
      line("c",{x:0,y:10},{x:10,y:0}), line("d",{x:10,y:0},{x:0,y:0})
    ]};
    expect(validateAnalyticContour(bowTie).valid).toBe(false);
    const overlap: AnalyticContour = {id:"overlap",role:"outer",segments:[
      line("a",{x:0,y:0},{x:10,y:0}), line("b",{x:10,y:0},{x:5,y:0}),
      line("c",{x:5,y:0},{x:5,y:5}), line("d",{x:5,y:5},{x:0,y:0})
    ]};
    expect(validateAnalyticContour(overlap).valid).toBe(false);
  });

  it("validates globally unique IDs and exactly one outer contour", () => {
    const valid = {schemaVersion:1 as const,id:"set",unit:"mm" as const,contours:[{
      id:"outer",role:"outer" as const,segments:[
        line("l1",{x:0,y:0},{x:10,y:0}),line("l2",{x:10,y:0},{x:10,y:10}),
        line("l3",{x:10,y:10},{x:0,y:10}),line("l4",{x:0,y:10},{x:0,y:0})
      ]
    }]};
    expect(validateAnalyticContourSet(valid).valid).toBe(true);
    expect(validateAnalyticContourSet({...valid,contours:[...valid.contours,{...valid.contours[0],id:"outer2"}]}).valid).toBe(false);
  });
});
