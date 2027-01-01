import type { PerimeterChainInput } from "../core/perimeter-chain";
import type { PerimeterEdge } from "../core/perimeter-part";
import { buildSteppedPerimeter } from "./perimeter-stepped";
import type { PerimeterBandTrims } from "./perimeter-stepped";
import type { Point2D } from "./types";

/** Section plane coordinates: x = horizontal X or Y of part; y = Z. */
export type SectionCurve =
  | { kind: "line"; start: Point2D; end: Point2D }
  | { kind: "arc"; start: Point2D; end: Point2D; center: Point2D; radius: number; sweepRad: number };
export interface FormedSection {
  axis: "XZ" | "YZ";
  station: number;
  curves: SectionCurve[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}
const TAU = 2 * Math.PI;
const normal = (theta: number): Point2D => ({ x: -Math.sin(theta), y: Math.cos(theta) });
const along = (p: Point2D, v: Point2D, length: number): Point2D => ({ x: p.x + v.x * length, y: p.y + v.y * length });
const line = (start: Point2D, end: Point2D): SectionCurve => ({ kind: "line", start, end });
const mod = (a: number) => (a % TAU + TAU) % TAU;
type Strip = { upper: SectionCurve; lower: SectionCurve; present: boolean };

function edgeStrips(input: PerimeterChainInput, edge: PerimeterEdge, trims: PerimeterBandTrims, station: number, span: number): Strip[] {
  const half = input.thickness / 2;
  let p: Point2D = { x: 0, y: 0 }, theta = 0;
  const strips: Strip[] = [];
  const present = (index: number) => station >= trims[edge][index].startTrim && station <= span - trims[edge][index].endTrim;
  input.edges[edge].bends.forEach((bend, index) => {
    const sign = bend.direction === "up" ? 1 : -1;
    const sweepRad = sign * bend.angleDeg * Math.PI / 180;
    // Physical mid-surface is R+t/2, not the neutral axis used for BA.
    const midRadius = bend.insideRadius + half;
    const center = along(p, normal(theta), sign * midRadius);
    const nextTheta = theta + sweepRad;
    const next = along(center, normal(nextTheta), -sign * midRadius);
    const arc = (offset: number): SectionCurve => ({
      kind: "arc", start: along(p, normal(theta), offset), end: along(next, normal(nextTheta), offset),
      center: { ...center }, radius: midRadius - sign * offset, sweepRad
    });
    strips.push({ upper: arc(half), lower: arc(-half), present: present(2 * index) });
    p = next;
    theta = nextTheta;
    const straightEnd = along(p, { x: Math.cos(theta), y: Math.sin(theta) }, bend.straightLength);
    strips.push({
      upper: line(along(p, normal(theta), half), along(straightEnd, normal(theta), half)),
      lower: line(along(p, normal(theta), -half), along(straightEnd, normal(theta), -half)),
      present: present(2 * index + 1)
    });
    p = straightEnd;
  });
  return strips;
}
function transform(curve: SectionCurve, origin: number, sign: number): SectionCurve {
  const point = (p: Point2D) => ({ x: origin + sign * p.x, y: p.y });
  const common = { start: point(curve.start), end: point(curve.end) };
  return curve.kind === "line" ? { kind: "line", ...common } :
    { kind: "arc", ...common, center: point(curve.center), radius: curve.radius, sweepRad: sign * curve.sweepRad };
}
function bounds(curves: SectionCurve[]): FormedSection["bounds"] {
  const points: Point2D[] = [];
  for (const curve of curves) {
    points.push(curve.start, curve.end);
    if (curve.kind !== "arc") continue;
    const start = Math.atan2(curve.start.y - curve.center.y, curve.start.x - curve.center.x);
    for (const angle of [0, Math.PI / 2, Math.PI, 3 * Math.PI / 2]) {
      const travel = mod(curve.sweepRad > 0 ? angle - start : start - angle);
      if (travel <= Math.abs(curve.sweepRad) + 1e-12) {
        points.push({ x: curve.center.x + curve.radius * Math.cos(angle), y: curve.center.y + curve.radius * Math.sin(angle) });
      }
    }
  }
  if (points.some(p => !Number.isFinite(p.x) || !Number.isFinite(p.y))) throw new Error("Nonfinite formed section");
  return { minX: Math.min(...points.map(p => p.x)), maxX: Math.max(...points.map(p => p.x)),
    minZ: Math.min(...points.map(p => p.y)), maxZ: Math.max(...points.map(p => p.y)) };
}

/** Two actual center sections of the nominal sheet envelope, excluding through-cut features.
 * Strip presence is determined by the same CCW trims as the flat pattern.
 * No collision, thinning, springback, visibility or cutout projection analysis. */
export function buildFormedPerimeterSections(input: PerimeterChainInput, trims: PerimeterBandTrims): FormedSection[] {
  buildSteppedPerimeter(input, trims); // enforce identical validated source constraints
  const half = input.thickness / 2;
  function section(axis: "XZ" | "YZ", length: number, span: number, negative: PerimeterEdge, positive: PerimeterEdge): FormedSection {
    const station = span / 2;
    const curves: SectionCurve[] = [
      line({ x: 0, y: half }, { x: length, y: half }),
      line({ x: 0, y: -half }, { x: length, y: -half })
    ];
    for (const [edge, origin, sign] of [[negative, 0, -1], [positive, length, 1]] as const) {
      const strips = edgeStrips(input, edge, trims, station, span);
      if (!strips[0]?.present) curves.push(line({ x: origin, y: -half }, { x: origin, y: half }));
      strips.forEach((strip, i) => {
        if (!strip.present) return;
        const upper = transform(strip.upper, origin, sign), lower = transform(strip.lower, origin, sign);
        curves.push(upper, lower);
        if (i > 0 && !strips[i-1].present) curves.push(line(upper.start, lower.start));
        if (!strips[i+1]?.present) curves.push(line(upper.end, lower.end));
      });
    }
    return { axis, station, curves, bounds: bounds(curves) };
  }
  return [
    section("XZ", input.baseWidth, input.baseHeight, "left", "right"),
    section("YZ", input.baseHeight, input.baseWidth, "bottom", "top")
  ];
}
