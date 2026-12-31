/** Formed-part source, not a flat drawing or a tooling setup. All lengths in mm. */
export const perimeterEdges = ["left", "right", "bottom", "top"] as const;
export type PerimeterEdge = typeof perimeterEdges[number];
export const perimeterCorners = ["bottom-left", "bottom-right", "top-left", "top-right"] as const;
export type PerimeterCorner = typeof perimeterCorners[number];
export type DimensionReference = "tangent" | "outside-sharp";
export type PerimeterFlange =
  | { enabled: false }
  | { enabled: true; length: number; reference: DimensionReference;
      insideRadius: number; kFactor: number; angleDeg: number; direction: "up" | "down" };
/** Explicit square-ended edge separation, measured along each base tangent edge. */
export type PerimeterCornerRelief =
  | { kind: "none" }
  | { kind: "rectangular-open"; xClearance: number; yClearance: number };
export interface PerimeterPartV1 {
  schemaVersion: 1;
  unit: "mm";
  thickness: number;
  base: { width: number; height: number; reference: DimensionReference };
  edges: Record<PerimeterEdge, PerimeterFlange>;
  corners: Record<PerimeterCorner, PerimeterCornerRelief>;
}
