import { calculateBendAllowance } from "./bend";
import type { PerimeterEdge } from "./perimeter-part";

/** Ordered outward from the base tangent boundary. Dimensions are tangent lengths. */
export interface EdgeChain {
  bends: { insideRadius: number; kFactor: number; angleDeg: number; direction: "up" | "down"; straightLength: number }[];
}
export interface PerimeterChainInput {
  thickness: number;
  baseWidth: number;
  baseHeight: number;
  edges: Record<PerimeterEdge, EdgeChain>;
}
function positive(value: number, name: string) {
  if (!Number.isFinite(value) || value <= 0) throw new Error(name + " must be positive and finite");
}
export function developEdgeChain(thickness: number, chain: EdgeChain) {
  positive(thickness, "Thickness");
  if (!Array.isArray(chain.bends)) throw new Error("Missing bend chain");
  let extension = 0;
  const zones = chain.bends.map(bend => {
    positive(bend.straightLength, "Straight length");
    if (bend.direction !== "up" && bend.direction !== "down") throw new Error("Invalid direction");
    if (!(bend.angleDeg > 0 && bend.angleDeg <= 90)) throw new Error("Unsupported angle");
    const { bendAllowance } = calculateBendAllowance({ ...bend, thickness });
    const start = extension;
    const end = start + bendAllowance;
    extension = end + bend.straightLength;
    if (!Number.isFinite(extension) || end <= start || extension <= end) throw new Error("Invalid developed interval");
    return { start, end, axis: start + bendAllowance / 2, bendAllowance, direction: bend.direction, angleDeg: bend.angleDeg };
  });
  return { extension, zones };
}
/** Envelope only: does not imply a valid cutting contour or formed collision check. */
export function developPerimeterChains(input: PerimeterChainInput) {
  positive(input.baseWidth, "Base width");
  positive(input.baseHeight, "Base height");
  const left = developEdgeChain(input.thickness, input.edges.left);
  const right = developEdgeChain(input.thickness, input.edges.right);
  const bottom = developEdgeChain(input.thickness, input.edges.bottom);
  const top = developEdgeChain(input.thickness, input.edges.top);
  const width = input.baseWidth + left.extension + right.extension;
  const height = input.baseHeight + bottom.extension + top.extension;
  positive(width, "Flat width");
  positive(height, "Flat height");
  return { width, height, edges: { left, right, bottom, top } };
}
