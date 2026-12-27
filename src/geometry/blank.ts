import { validateGeometryDocument } from "./validate";
import type { GeometryDocument, Point2D } from "./types";

export type BlankEndTreatment = "square";

export interface ContourEdge {
  id: string;
  start: Point2D;
  end: Point2D;
  length: number;
}

export interface ClosedCuttingContour {
  id: string;
  kind: "cutting-contour";
  role: "outer";
  edges: ContourEdge[];
  perimeter: number;
  closed: true;
}

export interface FlatPatternBlank {
  schemaVersion: 1;
  id: string;
  unit: "mm";
  sourceGeometryId: string;
  width: number;
  endTreatment: BlankEndTreatment;
  cuttingContour: ClosedCuttingContour;
}

export interface FlatPatternBlankInput {
  developedGeometry: GeometryDocument;
  width: number;
  endTreatment?: BlankEndTreatment;
  blankId?: string;
}

export interface BlankValidationResult {
  valid: boolean;
  errors: string[];
}

const finitePositive = (value: number): boolean =>
  Number.isFinite(value) && value > 0;

const distance = (a: Point2D, b: Point2D): number =>
  Math.hypot(b.x - a.x, b.y - a.y);

/**
 * Builds the first supported closed blank: a constant-width rectangle
 * with square ends. This deliberately does not infer reliefs, corner
 * treatments, notches, holes, or trim allowances.
 */
export function buildRectangularBlank(input: FlatPatternBlankInput): FlatPatternBlank {
  const geometryValidation = validateGeometryDocument(input.developedGeometry);
  if (!geometryValidation.valid) {
    throw new Error(`Source developed geometry is invalid: ${geometryValidation.errors.join("; ")}`);
  }
  if (!finitePositive(input.width)) {
    throw new Error("Blank width must be a positive finite number");
  }
  const endTreatment = input.endTreatment ?? "square";
  if (endTreatment !== "square") {
    throw new Error("Unsupported blank end treatment");
  }

  const length = input.developedGeometry.developedPath.totalLength;
  const corners: Point2D[] = [
    { x: 0, y: 0 },
    { x: length, y: 0 },
    { x: length, y: input.width },
    { x: 0, y: input.width }
  ];
  const edges: ContourEdge[] = corners.map((start, index) => {
    const end = corners[(index + 1) % corners.length];
    return {
      id: `outer-edge-${index + 1}`,
      start,
      end,
      length: distance(start, end)
    };
  });

  const blank: FlatPatternBlank = {
    schemaVersion: 1,
    id: input.blankId ?? "flat-pattern-blank-v1",
    unit: "mm",
    sourceGeometryId: input.developedGeometry.id,
    width: input.width,
    endTreatment,
    cuttingContour: {
      id: "outer-contour",
      kind: "cutting-contour",
      role: "outer",
      edges,
      perimeter: edges.reduce((sum, edge) => sum + edge.length, 0),
      closed: true
    }
  };

  const validation = validateFlatPatternBlank(blank, input.developedGeometry);
  if (!validation.valid) {
    throw new Error(`Generated blank failed validation: ${validation.errors.join("; ")}`);
  }
  return blank;
}

export function validateFlatPatternBlank(
  blank: FlatPatternBlank,
  sourceGeometry?: GeometryDocument
): BlankValidationResult {
  const errors: string[] = [];
  if (blank.schemaVersion !== 1) errors.push("Unsupported blank schema version");
  if (blank.unit !== "mm") errors.push("Unsupported blank unit");
  if (!blank.id.trim() || !blank.cuttingContour.id.trim()) errors.push("Blank and contour IDs are required");
  if (!finitePositive(blank.width)) errors.push("Blank width must be positive and finite");
  if (blank.endTreatment !== "square") errors.push("Unsupported blank end treatment");

  const contour = blank.cuttingContour;
  if (contour.kind !== "cutting-contour" || contour.role !== "outer" || contour.closed !== true) {
    errors.push("Outer cutting contour must be a closed cutting-contour");
  }
  if (contour.edges.length !== 4) errors.push("Rectangular outer contour must contain exactly four edges");

  const ids = [blank.id, contour.id];
  let measuredPerimeter = 0;
  contour.edges.forEach((edge, index) => {
    ids.push(edge.id);
    if (!edge.id.trim()) errors.push(`Contour edge ${index + 1} ID is required`);
    if (![edge.start.x, edge.start.y, edge.end.x, edge.end.y, edge.length].every(Number.isFinite)) {
      errors.push(`Contour edge ${index + 1} values must be finite`);
      return;
    }
    const actualLength = distance(edge.start, edge.end);
    if (edge.length <= 0 || Math.abs(actualLength - edge.length) > 1e-9) {
      errors.push(`Contour edge ${index + 1} length does not match its coordinates`);
    }
    const next = contour.edges[(index + 1) % contour.edges.length];
    if (next && (Math.abs(edge.end.x - next.start.x) > 1e-9 ||
      Math.abs(edge.end.y - next.start.y) > 1e-9)) {
      errors.push(`Contour edge ${index + 1} is not connected to the next edge`);
    }
    measuredPerimeter += edge.length;
  });
  if (contour.edges.length === 4) {
    contour.edges.forEach((edge, index) => {
      const horizontal = Math.abs(edge.start.y - edge.end.y) <= 1e-9;
      const vertical = Math.abs(edge.start.x - edge.end.x) <= 1e-9;
      if (horizontal === vertical) {
        errors.push(`Contour edge ${index + 1} must be exclusively horizontal or vertical`);
      }
      const expectedAxis = index % 2 === 0 ? horizontal : vertical;
      if (!expectedAxis) errors.push("Rectangular contour edges must alternate horizontal and vertical");
    });
    if (Math.abs(contour.edges[0].length - contour.edges[2].length) > 1e-9 ||
      Math.abs(contour.edges[1].length - contour.edges[3].length) > 1e-9) {
      errors.push("Opposite rectangular contour edges must have equal lengths");
    }
  }
  if (new Set(ids).size !== ids.length) errors.push("Blank geometry entity IDs must be unique");
  if (!Number.isFinite(contour.perimeter) || Math.abs(measuredPerimeter - contour.perimeter) > 1e-9) {
    errors.push("Contour perimeter does not match its edges");
  }

  if (sourceGeometry && validateGeometryDocument(sourceGeometry).valid) {
    const length = sourceGeometry.developedPath.totalLength;
    const expected = [
      { x: 0, y: 0 },
      { x: length, y: 0 },
      { x: length, y: blank.width },
      { x: 0, y: blank.width }
    ];
    contour.edges.forEach((edge, index) => {
      const start = expected[index];
      const end = expected[(index + 1) % expected.length];
      if (Math.abs(edge.start.x - start.x) > 1e-9 ||
        Math.abs(edge.start.y - start.y) > 1e-9 ||
        Math.abs(edge.end.x - end.x) > 1e-9 ||
        Math.abs(edge.end.y - end.y) > 1e-9) {
        errors.push("Cutting contour does not match the source length and blank width");
      }
    });
    const expectedPerimeter = 2 * (length + blank.width);
    if (Math.abs(contour.perimeter - expectedPerimeter) > 1e-9) {
      errors.push("Rectangular blank perimeter is incorrect");
    }
    if (blank.sourceGeometryId !== sourceGeometry.id) {
      errors.push("Blank source geometry ID does not match the supplied geometry");
    }
  }

  return { valid: errors.length === 0, errors };
}
