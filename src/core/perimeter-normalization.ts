import { calculateBendGeometry } from "./bend";
import { developPerimeterChains } from "./perimeter-chain";
import type { EdgeChain, PerimeterChainInput } from "./perimeter-chain";
import type { PerimeterEdge } from "./perimeter-part";

/** Each endpoint is explicit. Sharp means the virtual intersection of faces
 * at the adjacent bend, not a projected overall part dimension. */
export type EndpointReference = "tangent" | "inside-sharp" | "outside-sharp";
export interface SegmentDimension {
  length: number;
  start: EndpointReference;
  end: EndpointReference;
}
export type FormedBend = Omit<EdgeChain["bends"][number], "straightLength">;
export interface FormedEdgeChain {
  bends: (FormedBend & { segment: SegmentDimension })[];
}
export interface FormedPerimeterInput {
  thickness: number;
  baseWidth: SegmentDimension;
  baseHeight: SegmentDimension;
  edges: Record<PerimeterEdge, FormedEdgeChain>;
}
function positive(value: number, name: string): void {
  if (!Number.isFinite(value) || value <= 0) throw new Error(name + " must be positive and finite");
}
function validateBend(thickness: number, bend: FormedBend): void {
  if (bend.direction !== "up" && bend.direction !== "down") throw new Error("Invalid bend direction");
  if (!(bend.angleDeg > 0 && bend.angleDeg <= 90)) throw new Error("Unsupported bend angle");
  calculateBendGeometry({ ...bend, thickness });
}
function setback(thickness: number, reference: EndpointReference, bend?: FormedBend): number {
  if (reference === "tangent") return 0;
  if (reference !== "inside-sharp" && reference !== "outside-sharp") throw new Error("Invalid endpoint reference");
  if (!bend) throw new Error("Sharp reference requires an adjacent bend");
  const radius = bend.insideRadius + (reference === "outside-sharp" ? thickness : 0);
  return radius * Math.tan(bend.angleDeg * Math.PI / 360);
}
/** Both endpoint setbacks are measured along the segment's own direction.
 * References are local to each bend and remain valid for reversing chains. */
export function normalizeSegment(
  thickness: number,
  dimension: SegmentDimension,
  startBend?: FormedBend,
  endBend?: FormedBend
): number {
  positive(thickness, "Thickness");
  positive(dimension.length, "Segment dimension");
  if (startBend) validateBend(thickness, startBend);
  if (endBend) validateBend(thickness, endBend);
  const length = dimension.length - setback(thickness, dimension.start, startBend)
    - setback(thickness, dimension.end, endBend);
  positive(length, "Normalized tangent length");
  return length;
}
export function normalizeEdgeChain(thickness: number, chain: FormedEdgeChain): EdgeChain {
  positive(thickness, "Thickness");
  if (!Array.isArray(chain.bends)) throw new Error("Missing bend chain");
  return { bends: chain.bends.map((bend, index) => {
    const { segment, ...parameters } = bend;
    return { ...parameters, straightLength: normalizeSegment(thickness, segment, bend, chain.bends[index + 1]) };
  }) };
}
export function normalizePerimeter(input: FormedPerimeterInput): PerimeterChainInput {
  const { thickness, edges } = input;
  const normalized = {
    thickness,
    baseWidth: normalizeSegment(thickness, input.baseWidth, edges.left.bends[0], edges.right.bends[0]),
    baseHeight: normalizeSegment(thickness, input.baseHeight, edges.bottom.bends[0], edges.top.bends[0]),
    edges: {
      left: normalizeEdgeChain(thickness, edges.left),
      right: normalizeEdgeChain(thickness, edges.right),
      bottom: normalizeEdgeChain(thickness, edges.bottom),
      top: normalizeEdgeChain(thickness, edges.top)
    }
  };
  return normalized;
}
export function developFormedPerimeter(input: FormedPerimeterInput) {
  const normalized = normalizePerimeter(input);
  return { normalized, developed: developPerimeterChains(normalized) };
}
