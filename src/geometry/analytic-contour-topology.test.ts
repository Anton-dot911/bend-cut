import { describe, expect, it } from "vitest";
import { classifyPointInAnalyticContour, validateAnalyticContourTopology } from "./analytic-contour-topology";
import type { AnalyticContour, AnalyticContourSegment } from "./analytic-contours";

const line = (id: string, x1: number, y1: number, x2: number, y2: number): AnalyticContourSegment => ({ id, kind: "line", start: {x:x1,y:y1}, end: {x:x2,y:y2} });
const rectangle = (id: string, role: "outer" | "inner", x: number, y: number, w: number, h: number): AnalyticContour => ({
  id, role, segments: [line(id+"-1",x,y,x+w,y), line(id+"-2",x+w,y,x+w,y+h), line(id+"-3",x+w,y+h,x,y+h), line(id+"-4",x,y+h,x,y)]
});

describe("analytic contour topology", () => {
  it("classifies points inside, outside, and on a contour", () => {
    const ring = rectangle("outer","outer",0,0,20,10);
    expect(classifyPointInAnalyticContour({x:10,y:5},ring)).toBe("inside");
    expect(classifyPointInAnalyticContour({x:25,y:5},ring)).toBe("outside");
    expect(classifyPointInAnalyticContour({x:0,y:5},ring)).toBe("boundary");
  });
  it("accepts separated inner contours strictly inside the outer contour", () => {
    const set = {schemaVersion:1 as const,id:"set",unit:"mm" as const,contours:[rectangle("outer","outer",0,0,100,80),rectangle("a","inner",10,10,10,10),rectangle("b","inner",50,40,20,20)]};
    expect(validateAnalyticContourTopology(set).valid).toBe(true);
  });
  it("rejects inner contours outside or touching the outer contour", () => {
    const outer = rectangle("outer","outer",0,0,100,80);
    expect(validateAnalyticContourTopology({schemaVersion:1,id:"s",unit:"mm",contours:[outer,rectangle("outside","inner",110,10,10,10)]}).valid).toBe(false);
    expect(validateAnalyticContourTopology({schemaVersion:1,id:"s",unit:"mm",contours:[outer,rectangle("touch","inner",90,10,10,10)]}).valid).toBe(false);
  });
  it("rejects touching and nested inner openings", () => {
    const outer = rectangle("outer","outer",0,0,100,100);
    const touching = [outer,rectangle("a","inner",10,10,20,20),rectangle("b","inner",30,10,20,20)];
    expect(validateAnalyticContourTopology({schemaVersion:1,id:"s",unit:"mm",contours:touching}).valid).toBe(false);
    const nested = [outer,rectangle("a","inner",10,10,50,50),rectangle("b","inner",20,20,10,10)];
    expect(validateAnalyticContourTopology({schemaVersion:1,id:"s",unit:"mm",contours:nested}).valid).toBe(false);
  });
});
