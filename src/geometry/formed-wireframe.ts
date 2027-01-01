import { developPerimeterChains } from "../core/perimeter-chain";
import type { PerimeterChainInput } from "../core/perimeter-chain";
import { perimeterEdges } from "../core/perimeter-part";
import type { PerimeterEdge } from "../core/perimeter-part";
import { buildEdgeFaceStrips } from "./formed-perimeter";
import type { SectionCurve } from "./formed-perimeter";
import { buildSteppedPerimeter } from "./perimeter-stepped";
import type { PerimeterBandTrims } from "./perimeter-stepped";
import { buildPerimeterCutoutDocument, buildRectangularOpening } from "./perimeter-cutouts";
import type { PerimeterCutout } from "./perimeter-cutouts";
import { analyticArcSweepDegrees } from "./analytic-contours";
import type { Point2D } from "./types";

export interface Point3D { x: number; y: number; z: number }
export type WireCurve =
  | { kind: "line"; start: Point3D; end: Point3D }
  | { kind: "arc"; center: Point3D; u: Point3D; v: Point3D; startRad: number; sweepRad: number };
type FaceMap = (p: Point2D) => Point3D;
interface PlanarPatch { minX: number; maxX: number; minY: number; maxY: number; faces: FaceMap[] }
const EPS = 1e-9;
const sub = (a: Point3D, b: Point3D): Point3D => ({ x: a.x-b.x, y: a.y-b.y, z: a.z-b.z });
const line = (start: Point3D, end: Point3D): WireCurve => ({ kind: "line", start, end });

/** Nominal physical face boundaries, including internal tangent seams.
 * This is a wireframe, not a closed solid or hidden-line-removed model. */
export function buildFormedWireframe(input: PerimeterChainInput, trims: PerimeterBandTrims, cutouts: PerimeterCutout[]) {
  const perimeter = buildSteppedPerimeter(input, trims);
  buildPerimeterCutoutDocument(perimeter, cutouts); // validate complete flat source first
  const developed = developPerimeterChains(input);
  const { baseWidth: w, baseHeight: h, thickness } = input;
  const half = thickness / 2;
  const curves: WireCurve[] = [];
  const featureCurves: WireCurve[] = [];
  const baseFaces: FaceMap[] = [half, -half].map(z => p => ({ ...p, z }));
  const patches: PlanarPatch[] = [{ minX: 0, maxX: w, minY: 0, maxY: h, faces: baseFaces }];
  const corners = [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }];
  for (const face of baseFaces) corners.forEach((p,i) => curves.push(line(face(p),face(corners[(i+1)%4]))));
  for (const p of corners) curves.push(line(baseFaces[0](p),baseFaces[1](p)));

  const xyz = (edge: PerimeterEdge, s: number, d: number, z: number): Point3D => {
    switch (edge) {
      case "bottom": return { x: s, y: -d, z };
      case "right": return { x: w+d, y: s, z };
      case "top": return { x: w-s, y: h+d, z };
      case "left": return { x: -d, y: h-s, z };
    }
  };
  const local = (edge: PerimeterEdge, p: Point2D): [number, number] => {
    switch (edge) {
      case "bottom": return [p.x, -p.y];
      case "right": return [p.y, p.x-w];
      case "top": return [w-p.x, p.y-h];
      case "left": return [h-p.y, -p.x];
    }
  };
  for (const edge of perimeterEdges) {
    const span = edge === "left" || edge === "right" ? h : w;
    const strips = buildEdgeFaceStrips(input, edge);
    const { zones, extension } = developed.edges[edge];
    const intervals = zones.flatMap((z,i) => [
      { from: z.start, to: z.end },
      { from: z.end, to: zones[i+1]?.start ?? extension }
    ]);
    strips.forEach((strip,i) => {
      const a = trims[edge][i].startTrim, b = span-trims[edge][i].endTrim;
      const lift = (c: SectionCurve, s: number): WireCurve => {
        const at = (p: Point2D) => xyz(edge,s,p.x,p.y);
        if (c.kind === "line") return line(at(c.start), at(c.end));
        const center = at(c.center);
        return { kind: "arc", center,
          u: sub(at({ x: c.center.x+c.radius, y: c.center.y }),center),
          v: { x: 0, y: 0, z: c.radius },
          startRad: Math.atan2(c.start.y-c.center.y,c.start.x-c.center.x), sweepRad: c.sweepRad };
      };
      for (const c of [strip.upper,strip.lower]) {
        curves.push(lift(c,a),lift(c,b),line(xyz(edge,a,c.start.x,c.start.y),xyz(edge,b,c.start.x,c.start.y)),
          line(xyz(edge,a,c.end.x,c.end.y),xyz(edge,b,c.end.x,c.end.y)));
      }
      for (const s of [a,b]) for (const end of ["start","end"] as const) {
        const u=strip.upper[end], l=strip.lower[end];
        curves.push(line(xyz(edge,s,u.x,u.y),xyz(edge,s,l.x,l.y)));
      }
      if (i % 2 === 1) {
        const { from,to } = intervals[i];
        const flatA=xyz(edge,a,from,0), flatB=xyz(edge,b,to,0);
        const faces = [strip.upper,strip.lower].map(c => (p: Point2D) => {
          const [s,d]=local(edge,p), f=(d-from)/(to-from);
          return xyz(edge,s,c.start.x+f*(c.end.x-c.start.x),c.start.y+f*(c.end.y-c.start.y));
        });
        patches.push({ minX: Math.min(flatA.x,flatB.x), maxX: Math.max(flatA.x,flatB.x),
          minY: Math.min(flatA.y,flatB.y), maxY: Math.max(flatA.y,flatB.y), faces });
      }
    });
  }
  const omitted: number[] = [];
  cutouts.forEach((feature,i) => {
    const r=feature.kind === "circle" ? feature.diameter/2 : 0;
    const box=feature.kind === "circle"
      ? { minX: feature.x-r, maxX: feature.x+r, minY: feature.y-r, maxY: feature.y+r }
      : { minX: feature.x, maxX: feature.x+feature.width, minY: feature.y, maxY: feature.y+feature.height };
    // Conservative: a feature must be strictly within one planar patch.
    const patch=patches.find(p=>box.minX>p.minX+EPS && box.maxX<p.maxX-EPS && box.minY>p.minY+EPS && box.maxY<p.maxY-EPS);
    if (!patch) { omitted.push(i+1); return; }
    for (const face of patch.faces) {
      const arc=(x:number,y:number,radius:number,startRad:number,sweepRad:number): WireCurve => {
        const center=face({x,y});
        return { kind:"arc", center, u:sub(face({x:x+radius,y}),center), v:sub(face({x,y:y+radius}),center), startRad,sweepRad };
      };
      if (feature.kind === "circle") featureCurves.push(arc(feature.x,feature.y,r,0,2*Math.PI));
      else for (const s of buildRectangularOpening(feature,"feature").segments) {
        featureCurves.push(s.kind==="line" ? line(face(s.start),face(s.end)) :
          arc(s.center.x,s.center.y,s.radius,s.startAngleDeg*Math.PI/180,analyticArcSweepDegrees(s)*Math.PI/180*(s.direction==="ccw"?1:-1)));
      }
    }
  });
  return { curves, featureCurves, omitted };
}
