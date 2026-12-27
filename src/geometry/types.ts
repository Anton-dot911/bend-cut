export type LengthUnit = "mm";
export type BendDirection = "up" | "down" | "unspecified";
export type GeometrySegmentRole = "straight" | "bend-allowance";

export interface Point2D {
  x: number;
  y: number;
}

export interface LineSegment {
  id: string;
  kind: "line";
  role: GeometrySegmentRole;
  sourceIndex: number;
  start: Point2D;
  end: Point2D;
  length: number;
}

export interface DevelopedPath {
  id: string;
  kind: "developed-path";
  unit: LengthUnit;
  segments: LineSegment[];
  totalLength: number;
  closed: false;
}

export interface BendStation {
  id: string;
  kind: "bend-station";
  bendIndex: number;
  zoneStart: number;
  zoneEnd: number;
  station: number;
  bendAllowance: number;
  angleDeg: number;
  direction: BendDirection;
}

export interface GeometrySource {
  calculationMode: "tangent-to-tangent";
  straightSegments: number[];
  bendAllowances: number[];
  bendAnglesDeg: number[];
  bendDirections: BendDirection[];
}

export interface GeometryDocument {
  schemaVersion: 1;
  id: string;
  unit: LengthUnit;
  developedPath: DevelopedPath;
  bendStations: BendStation[];
  source: GeometrySource;
}

export interface GeometryValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export interface GeometryBuildInput {
  straightSegments: number[];
  bendAllowances: number[];
  bendAnglesDeg: number[];
  bendDirections?: BendDirection[];
  documentId?: string;
}

/** Validation tolerance in millimetres. It is never used to modify coordinates. */
export const GEOMETRY_TOLERANCE = 1e-9;
