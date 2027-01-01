import { developPerimeterChains } from "../core/perimeter-chain";
import type { PerimeterChainInput } from "../core/perimeter-chain";
import type { PerimeterEdge } from "../core/perimeter-part";
import { ANALYTIC_CONTOUR_TOLERANCE_MM as EPS, validateAnalyticContourSet } from "./analytic-contours";
import type { AnalyticContourSet } from "./analytic-contours";
import { validateAnalyticContourTopology } from "./analytic-contour-topology";
import type { Point2D } from "./types";

/** Trims measured along the CCW traversal of the base edge. */
export interface EdgeBandTrim { startTrim: number; endTrim: number }
/** One pair of bands (bend zone, straight segment) per bend, in outward order. */
export type PerimeterBandTrims = Record<PerimeterEdge, EdgeBandTrim[]>;
export interface PerimeterBendAxis {
  edge: PerimeterEdge;
  bendIndex: number;
  start: Point2D;
  end: Point2D;
  angleDeg: number;
  direction: "up" | "down";
}
const order = ["bottom", "right", "top", "left"] as const;
type Band = { from: number; to: number; a: number; b: number };

export function buildSteppedPerimeter(input: PerimeterChainInput, trims: PerimeterBandTrims, id = "perimeter") {
  const developed = developPerimeterChains(input);
  const { baseWidth: w, baseHeight: h } = input;
  if (!id.trim()) throw new Error("Perimeter ID required");
  const length = (edge: PerimeterEdge) => edge === "bottom" || edge === "top" ? w : h;
  const point = (edge: PerimeterEdge, s: number, d: number): Point2D => {
    switch (edge) {
      case "bottom": return { x: s, y: -d };
      case "right": return { x: w + d, y: s };
      case "top": return { x: w - s, y: h + d };
      case "left": return { x: -d, y: h - s };
    }
  };
  const bands = {} as Record<PerimeterEdge, Band[]>;
  for (const edge of order) {
    const { zones, extension } = developed.edges[edge];
    const edgeTrims = trims[edge];
    if (!Array.isArray(edgeTrims) || edgeTrims.length !== 2 * zones.length) {
      throw new Error(edge + ": expected two explicit trims per bend");
    }
    const intervals = zones.flatMap((zone, i) => [
      { from: zone.start, to: zone.end },
      { from: zone.end, to: zones[i + 1]?.start ?? extension }
    ]);
    bands[edge] = intervals.map((interval, i) => {
      const { startTrim, endTrim } = edgeTrims[i];
      if (![startTrim, endTrim].every(v => Number.isFinite(v) && v >= 0)) {
        throw new Error(edge + ": invalid trim");
      }
      const a = startTrim, b = length(edge) - endTrim;
      if (b - a <= EPS || interval.to - interval.from <= EPS) throw new Error(edge + ": exhausted band");
      return { ...interval, a, b };
    });
    bands[edge].forEach((band, i) => {
      const previous = bands[edge][i - 1];
      if (previous && Math.min(previous.b, band.b) - Math.max(previous.a, band.a) <= EPS) {
        throw new Error(edge + ": adjacent bands must share a positive span");
      }
    });
  }
  for (let i = 0; i < order.length; i++) {
    const edge = order[i], next = order[(i + 1) % order.length];
    const first = bands[edge][0], second = bands[next][0];
    if (first && second && (length(edge) - first.b <= EPS || second.a <= EPS)) {
      throw new Error(edge + "/" + next + ": explicit positive corner clearance required");
    }
  }
  const vertices: Point2D[] = [];
  const append = (p: Point2D) => {
    const last = vertices[vertices.length - 1];
    if (!last || last.x !== p.x || last.y !== p.y) vertices.push(p);
  };
  const bendAxes: PerimeterBendAxis[] = [];
  let area = w * h;
  for (const edge of order) {
    const strips = bands[edge];
    append(point(edge, 0, 0));
    for (const band of strips) {
      append(point(edge, band.a, band.from));
      append(point(edge, band.a, band.to));
      area += (band.b - band.a) * (band.to - band.from);
    }
    for (let i = strips.length - 1; i >= 0; i--) {
      const band = strips[i];
      append(point(edge, band.b, band.to));
      append(point(edge, band.b, band.from));
    }
    append(point(edge, length(edge), 0));
    developed.edges[edge].zones.forEach((zone, bendIndex) => {
      const band = strips[2 * bendIndex];
      bendAxes.push({ edge, bendIndex, start: point(edge, band.a, zone.axis),
        end: point(edge, band.b, zone.axis), angleDeg: zone.angleDeg, direction: zone.direction });
    });
  }
  const last = vertices[vertices.length - 1];
  if (last.x === vertices[0].x && last.y === vertices[0].y) vertices.pop();
  const contourSet: AnalyticContourSet = {
    schemaVersion: 1, unit: "mm", id: id + ":contours",
    contours: [{ id: id + ":outer", role: "outer", segments: vertices.map((start, i) => ({
      id: id + ":line:" + i, kind: "line", start: { ...start }, end: { ...vertices[(i + 1) % vertices.length] }
    })) }]
  };
  const validation = validateAnalyticContourSet(contourSet);
  if (!validation.valid) throw new Error(validation.errors.join("; "));
  const topology = validateAnalyticContourTopology(contourSet);
  if (!topology.valid) throw new Error(topology.errors.join("; "));
  if (!Number.isFinite(area)) throw new Error("Invalid area");
  return { contourSet, bendAxes, area, width: developed.width, height: developed.height };
}
