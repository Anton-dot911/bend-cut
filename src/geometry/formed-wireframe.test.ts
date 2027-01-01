import { describe, expect, it } from "vitest";
import { buildFormedWireframe } from "./formed-wireframe";
import { projectWireCurve, serializeFormedWireframeSvg } from "./formed-wireframe-svg";
import type { PerimeterChainInput } from "../core/perimeter-chain";
import type { PerimeterBandTrims } from "./perimeter-stepped";
import { developPerimeterChains } from "../core/perimeter-chain";

const base=():PerimeterChainInput=>({thickness:1.2,baseWidth:100,baseHeight:60,edges:{left:{bends:[]},right:{bends:[]},bottom:{bends:[]},top:{bends:[]}}});
const trims=():PerimeterBandTrims=>({left:[],right:[],bottom:[],top:[]});
const bend={insideRadius:1.2,kFactor:.35,angleDeg:90,direction:"up" as const,straightLength:20};
describe("formed orthographic wireframe",()=>{
  it("projects base circular holes on both physical faces",()=>{
    const model=buildFormedWireframe(base(),trims(),[{kind:"circle",x:20,y:30,diameter:8}]);
    expect(model.curves).toHaveLength(12);
    expect(model.featureCurves).toHaveLength(2);
    expect(model.omitted).toEqual([]);
    const c=model.featureCurves[0];
    if(c.kind!=="arc")throw Error("Expected circle");
    expect(c.center).toEqual({x:20,y:30,z:.6});
    expect(projectWireCurve(c,"XY").path).toContain(" A 4 4 ");
    expect(projectWireCurve(c,"XZ").path).toContain(" L ");
    expect(serializeFormedWireframeSvg(model)).toContain("Бічний вид YZ");
  });
  it("maps a straight vertical flange hole using BA only for flat location",()=>{
    const input=base(),t=trims();
    input.edges.right.bends=[bend];t.right=[{startTrim:0,endTrim:0},{startTrim:0,endTrim:0}];
    const ba=developPerimeterChains(input).edges.right.zones[0].bendAllowance;
    const model=buildFormedWireframe(input,t,[{kind:"circle",x:100+ba+5,y:30,diameter:4}]);
    expect(model.omitted).toEqual([]);
    const c=model.featureCurves[0];
    if(c.kind!=="arc")throw Error("Expected circle");
    expect(c.center.x).toBeCloseTo(101.2,10);
    expect(c.center.z).toBeCloseTo(6.8,10);
    expect(c.center.y).toBe(30);
    expect(projectWireCurve(c,"YZ").path).toContain(" A ");
  });
  it("blocks incomplete projections when a cutout crosses a bend",()=>{
    const input=base(),t=trims();
    input.edges.right.bends=[bend];t.right=[{startTrim:0,endTrim:0},{startTrim:0,endTrim:0}];
    const model=buildFormedWireframe(input,t,[{kind:"circle",x:100,y:30,diameter:4}]);
    expect(model.omitted).toEqual([1]);
    expect(()=>serializeFormedWireframeSvg(model)).toThrow(/Вирізи 1/);
  });
  it("projects edge-on curved extrema rather than just endpoints",()=>{
    const projected=projectWireCurve({kind:"arc",center:{x:0,y:0,z:0},u:{x:2,y:0,z:0},v:{x:0,y:0,z:2},startRad:-Math.PI/4,sweepRad:Math.PI/2},"XY");
    expect(Math.max(...projected.points.map(p=>p.x))).toBe(2);
    expect(projected.path).toContain(" L ");
  });
  it("maps a rounded base opening without tessellating it",()=>{
    const model=buildFormedWireframe(base(),trims(),[{kind:"rectangle",x:20,y:20,width:40,height:20,radius:3}]);
    expect(model.featureCurves.filter(c=>c.kind==="arc")).toHaveLength(8);
    expect(serializeFormedWireframeSvg(model)).toContain(" A 3 3 ");
  });
});
