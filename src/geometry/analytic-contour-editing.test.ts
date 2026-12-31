import { describe, expect, it } from "vitest";
import { replaceAnalyticContourSegments } from "./analytic-contour-editing";
import type { AnalyticContourSet, AnalyticContourSegment } from "./analytic-contours";

const rectangle: AnalyticContourSet = {
  schemaVersion: 1, id: "part", unit: "mm",
  contours: [{
    id: "outer", role: "outer", segments: [
      { id: "a", kind: "line", start: {x:0,y:0}, end: {x:100,y:0} },
      { id: "b", kind: "line", start: {x:100,y:0}, end: {x:100,y:60} },
      { id: "c", kind: "line", start: {x:100,y:60}, end: {x:0,y:60} },
      { id: "d", kind: "line", start: {x:0,y:60}, end: {x:0,y:0} }
    ]
  }]
};

const wider: AnalyticContourSegment[] = [
  { id: "a", kind: "line", start: {x:0,y:0}, end: {x:110,y:0} },
  { id: "b", kind: "line", start: {x:110,y:0}, end: {x:110,y:60} },
  { id: "c", kind: "line", start: {x:110,y:60}, end: {x:0,y:60} },
  { id: "d", kind: "line", start: {x:0,y:60}, end: {x:0,y:0} }
];

describe("replaceAnalyticContourSegments", () => {
  it("returns a valid immutable candidate for a connected contour edit", () => {
    const before = structuredClone(rectangle);
    const result = replaceAnalyticContourSegments(rectangle, "outer", wider);
    expect(result.valid).toBe(true);
    expect(result.contourSet?.contours[0].segments).toEqual(wider);
    expect(rectangle).toEqual(before);
    expect(result.contourSet).not.toBe(rectangle);
  });

  it("rejects a disconnected replacement without changing the source", () => {
    const broken = structuredClone(wider);
    (broken[1] as Extract<AnalyticContourSegment, {kind:"line"}>).start.x = 109;
    const before = structuredClone(rectangle);
    const result = replaceAnalyticContourSegments(rectangle, "outer", broken);
    expect(result.valid).toBe(false);
    expect(result.errors.join(" ")).toMatch(/disconnected/);
    expect(rectangle).toEqual(before);
    expect(result.contourSet).toBeUndefined();
  });

  it("rejects self-intersecting replacement geometry", () => {
    const bowTie: AnalyticContourSegment[] = [
      {id:"a",kind:"line",start:{x:0,y:0},end:{x:100,y:60}},
      {id:"b",kind:"line",start:{x:100,y:60},end:{x:0,y:60}},
      {id:"c",kind:"line",start:{x:0,y:60},end:{x:100,y:0}},
      {id:"d",kind:"line",start:{x:100,y:0},end:{x:0,y:0}}
    ];
    const result = replaceAnalyticContourSegments(rectangle, "outer", bowTie);
    expect(result.valid).toBe(false);
    expect(result.errors.join(" ")).toMatch(/intersect|overlap/);
  });

  it("rejects an edit that breaks cross-contour containment", () => {
    const withOpening: AnalyticContourSet = {
      ...structuredClone(rectangle),
      contours: [
        ...structuredClone(rectangle.contours),
        {id:"opening",role:"inner",segments:[
          {id:"i1",kind:"line",start:{x:20,y:20},end:{x:30,y:20}},
          {id:"i2",kind:"line",start:{x:30,y:20},end:{x:30,y:30}},
          {id:"i3",kind:"line",start:{x:30,y:30},end:{x:20,y:30}},
          {id:"i4",kind:"line",start:{x:20,y:30},end:{x:20,y:20}}
        ]}
      ]
    };
    const outside: AnalyticContourSegment[] = [
      {id:"a",kind:"line",start:{x:0,y:0},end:{x:100,y:0}},
      {id:"b",kind:"line",start:{x:100,y:0},end:{x:100,y:25}},
      {id:"c",kind:"line",start:{x:100,y:25},end:{x:0,y:25}},
      {id:"d",kind:"line",start:{x:0,y:25},end:{x:0,y:0}}
    ];
    const result = replaceAnalyticContourSegments(withOpening, "outer", outside);
    expect(result.valid).toBe(false);
    expect(result.errors.join(" ")).toMatch(/inside|touches|crosses/);
  });

  it("rejects an unknown contour ID", () => {
    const result = replaceAnalyticContourSegments(rectangle, "missing", wider);
    expect(result.valid).toBe(false);
    expect(result.errors.join(" ")).toMatch(/not found/);
  });
});
