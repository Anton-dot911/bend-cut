import { describe, expect, it } from "vitest";
import {
  arcLength, arcSweepDegrees, sampleArcForPreview, validateAnalyticCurve,
  validateCircularHoleSet, type CircularHoleSet
} from "./curves";

const outer = {
  id: "outer", role: "outer" as const,
  vertices: [{x:0,y:0},{x:100,y:0},{x:100,y:60},{x:0,y:60}]
};
const holeSet = (holes: CircularHoleSet["holes"]): CircularHoleSet =>
  ({schemaVersion:1,id:"part",unit:"mm",outer,holes});

describe("analytic circle and arc primitives",()=>{
  it("validates exact circle parameters without polygon conversion",()=>{
    expect(validateAnalyticCurve({id:"c1",kind:"circle",center:{x:10,y:20},radius:4}).valid).toBe(true);
    expect(validateAnalyticCurve({id:"c1",kind:"circle",center:{x:10,y:20},radius:0}).valid).toBe(false);
  });
  it("computes clockwise and counter-clockwise sweeps across zero degrees",()=>{
    const ccw={id:"a",kind:"arc" as const,center:{x:0,y:0},radius:10,startAngleDeg:350,endAngleDeg:10,direction:"ccw" as const};
    const cw={...ccw,direction:"cw" as const};
    expect(arcSweepDegrees(ccw)).toBeCloseTo(20);
    expect(arcSweepDegrees(cw)).toBeCloseTo(340);
    expect(arcLength(ccw)).toBeCloseTo(10*20*Math.PI/180);
  });
  it("rejects zero sweep and invalid radii",()=>{
    expect(validateAnalyticCurve({id:"a",kind:"arc",center:{x:0,y:0},radius:2,startAngleDeg:45,endAngleDeg:405,direction:"ccw"}).valid).toBe(false);
    expect(validateAnalyticCurve({id:"a",kind:"arc",center:{x:0,y:0},radius:-2,startAngleDeg:0,endAngleDeg:90,direction:"ccw"}).valid).toBe(false);
  });
  it("samples an arc only as a bounded display representation",()=>{
    const arc={id:"a",kind:"arc" as const,center:{x:0,y:0},radius:10,startAngleDeg:0,endAngleDeg:90,direction:"ccw" as const};
    const points=sampleArcForPreview(arc,30);
    expect(points).toHaveLength(4);
    expect(points[0].x).toBeCloseTo(10);
    expect(points[3].y).toBeCloseTo(10);
    expect(()=>sampleArcForPreview(arc,0)).toThrow();
  });
});

describe("exact circular through-hole validation",()=>{
  it("accepts a circle fully inside the polygonal outer contour",()=>{
    expect(validateCircularHoleSet(holeSet([{id:"h1",kind:"circle-hole",center:{x:20,y:20},radius:5}])).valid).toBe(true);
  });
  it("rejects holes outside or touching the outer boundary",()=>{
    expect(validateCircularHoleSet(holeSet([{id:"h1",kind:"circle-hole",center:{x:2,y:20},radius:5}])).valid).toBe(false);
    expect(validateCircularHoleSet(holeSet([{id:"h1",kind:"circle-hole",center:{x:5,y:20},radius:5}])).valid).toBe(false);
  });
  it("accepts separated circular holes",()=>{
    const holes=[
      {id:"h1",kind:"circle-hole" as const,center:{x:20,y:20},radius:5},
      {id:"h2",kind:"circle-hole" as const,center:{x:32,y:20},radius:5}
    ];
    expect(validateCircularHoleSet(holeSet(holes)).valid).toBe(true);
  });
  it("rejects overlapping or touching circular holes",()=>{
    const holes=[
      {id:"h1",kind:"circle-hole" as const,center:{x:20,y:20},radius:5},
      {id:"h2",kind:"circle-hole" as const,center:{x:30,y:20},radius:5}
    ];
    expect(validateCircularHoleSet(holeSet(holes)).valid).toBe(false);
    expect(validateCircularHoleSet(holeSet(holes.map((h,index)=>({...h,center:{...h.center,x:h.center.x-(index===1?1:0)}})))).valid).toBe(false);
  });
  it("rejects duplicate IDs and malformed runtime data without throwing",()=>{
    expect(validateCircularHoleSet(holeSet([{id:"outer",kind:"circle-hole",center:{x:20,y:20},radius:5}])).valid).toBe(false);
    expect(()=>validateCircularHoleSet(null as never)).not.toThrow();
    expect(validateCircularHoleSet(null as never).valid).toBe(false);
  });
});
