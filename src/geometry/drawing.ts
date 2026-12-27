import { validateFlatPatternBlank } from "./blank";
import { validateGeometryDocument } from "./validate";
import type { GeometryDocument, BendDirection } from "./types";
import type { FlatPatternBlank, ContourEdge } from "./blank";

export type DrawingLayerName = "CUT_OUTER" | "BEND_ZONE" | "BEND_AXIS";

export interface DrawingCutEdge extends ContourEdge {
  layer: "CUT_OUTER";
}

export interface DrawingBendZone {
  id: string;
  layer: "BEND_ZONE";
  kind: "bend-zone";
  bendIndex: number;
  xStart: number;
  xEnd: number;
  yStart: 0;
  yEnd: number;
  angleDeg: number;
  direction: BendDirection;
}

export interface DrawingBendAxis {
  id: string;
  layer: "BEND_AXIS";
  kind: "bend-axis";
  bendIndex: number;
  /** X coordinate is the midpoint of the developed bend-allowance interval. */
  x: number;
  yStart: 0;
  yEnd: number;
  angleDeg: number;
  direction: BendDirection;
  positionConvention: "bend-zone-midpoint-assumption";
}

export interface FlatPatternDrawing {
  schemaVersion: 1;
  id: string;
  unit: "mm";
  sourceGeometryId: string;
  sourceBlankId: string;
  width: number;
  layers: {
    CUT_OUTER: DrawingCutEdge[];
    BEND_ZONE: DrawingBendZone[];
    BEND_AXIS: DrawingBendAxis[];
  };
}

export interface DrawingValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Creates a layered drawing-data model. Bend zones are represented as
 * developed intervals spanning the blank width. Under the explicit V1
 * assumption, a separate BEND_AXIS line is placed at each interval midpoint.
 * This is a drawing convention, not a machine/tooling-calibrated position.
 */
export function buildFlatPatternDrawing(
  geometry: GeometryDocument,
  blank: FlatPatternBlank,
  drawingId = "flat-pattern-drawing-v1"
): FlatPatternDrawing {
  const geometryValidation = validateGeometryDocument(geometry);
  if (!geometryValidation.valid) {
    throw new Error(`Source geometry is invalid: ${geometryValidation.errors.join("; ")}`);
  }
  const blankValidation = validateFlatPatternBlank(blank, geometry);
  if (!blankValidation.valid) {
    throw new Error(`Source blank is invalid: ${blankValidation.errors.join("; ")}`);
  }

  const cutOuter = blank.cuttingContour.edges.map((edge): DrawingCutEdge => ({
    ...edge,
    layer: "CUT_OUTER"
  }));
  const bendZones = geometry.bendStations.map((bend): DrawingBendZone => ({
    id: `bend-zone-${bend.bendIndex + 1}`,
    layer: "BEND_ZONE",
    kind: "bend-zone",
    bendIndex: bend.bendIndex,
    xStart: bend.zoneStart,
    xEnd: bend.zoneEnd,
    yStart: 0,
    yEnd: blank.width,
    angleDeg: bend.angleDeg,
    direction: bend.direction
  }));

  const bendAxes = geometry.bendStations.map((bend): DrawingBendAxis => ({
    id: `bend-axis-${bend.bendIndex + 1}`,
    layer: "BEND_AXIS",
    kind: "bend-axis",
    bendIndex: bend.bendIndex,
    x: bend.station,
    yStart: 0,
    yEnd: blank.width,
    angleDeg: bend.angleDeg,
    direction: bend.direction,
    positionConvention: "bend-zone-midpoint-assumption"
  }));

  const drawing: FlatPatternDrawing = {
    schemaVersion: 1,
    id: drawingId,
    unit: "mm",
    sourceGeometryId: geometry.id,
    sourceBlankId: blank.id,
    width: blank.width,
    layers: { CUT_OUTER: cutOuter, BEND_ZONE: bendZones, BEND_AXIS: bendAxes }
  };
  const validation = validateFlatPatternDrawing(drawing, geometry, blank);
  if (!validation.valid) {
    throw new Error(`Generated drawing failed validation: ${validation.errors.join("; ")}`);
  }
  return drawing;
}

export function validateFlatPatternDrawing(
  drawing: FlatPatternDrawing,
  geometry?: GeometryDocument,
  blank?: FlatPatternBlank
): DrawingValidationResult {
  const errors: string[] = [];
  if (drawing.schemaVersion !== 1) errors.push("Unsupported drawing schema version");
  if (drawing.unit !== "mm") errors.push("Unsupported drawing unit");
  if (!drawing.id.trim() || !drawing.sourceGeometryId.trim() || !drawing.sourceBlankId.trim()) {
    errors.push("Drawing and source IDs are required");
  }
  if (!Number.isFinite(drawing.width) || drawing.width <= 0) errors.push("Drawing width must be positive and finite");

  const cutEdges = drawing.layers?.CUT_OUTER ?? [];
  const bendZones = drawing.layers?.BEND_ZONE ?? [];
  const bendAxes = drawing.layers?.BEND_AXIS ?? [];
  if (cutEdges.length !== 4) errors.push("CUT_OUTER layer must contain the four rectangular boundary edges");
  const ids = [...cutEdges.map(edge => edge.id), ...bendZones.map(zone => zone.id), ...bendAxes.map(axis => axis.id)];
  if (ids.some(id => !id.trim()) || new Set(ids).size !== ids.length) {
    errors.push("Drawing entity IDs must be non-empty and unique");
  }
  cutEdges.forEach(edge => {
    if (edge.layer !== "CUT_OUTER" || ![edge.start.x, edge.start.y, edge.end.x, edge.end.y, edge.length].every(Number.isFinite)) {
      errors.push("CUT_OUTER contains an invalid edge");
    }
  });
  bendZones.forEach((zone, index) => {
    if (zone.layer !== "BEND_ZONE" || zone.kind !== "bend-zone") errors.push(`Bend zone ${index + 1} has invalid layer semantics`);
    if (![zone.xStart, zone.xEnd, zone.yEnd, zone.angleDeg].every(Number.isFinite) ||
        zone.xStart < 0 || zone.xEnd <= zone.xStart || zone.yStart !== 0 ||
        zone.yEnd !== drawing.width || zone.angleDeg <= 0 || zone.angleDeg > 180) {
      errors.push(`Bend zone ${index + 1} has invalid bounds or metadata`);
    }
    if (!["up", "down", "unspecified"].includes(zone.direction)) errors.push(`Bend zone ${index + 1} has invalid direction`);
    if (zone.bendIndex !== index) errors.push(`Bend zone ${index + 1} has invalid bend index`);
  });

  bendAxes.forEach((axis, index) => {
    if (axis.layer !== "BEND_AXIS" || axis.kind !== "bend-axis" ||
        axis.positionConvention !== "bend-zone-midpoint-assumption") {
      errors.push(`Bend axis ${index + 1} has invalid layer semantics or convention`);
    }
    if (![axis.x, axis.yEnd, axis.angleDeg].every(Number.isFinite) ||
        axis.x < 0 || axis.yStart !== 0 || axis.yEnd !== drawing.width ||
        axis.angleDeg <= 0 || axis.angleDeg > 180) {
      errors.push(`Bend axis ${index + 1} has invalid coordinates or metadata`);
    }
    if (!["up", "down", "unspecified"].includes(axis.direction) || axis.bendIndex !== index) {
      errors.push(`Bend axis ${index + 1} has invalid bend metadata`);
    }
  });

  if (geometry) {
    const result = validateGeometryDocument(geometry);
    if (!result.valid) errors.push("Supplied source geometry is invalid");
    if (drawing.sourceGeometryId !== geometry.id) errors.push("Drawing source geometry ID does not match");
    if (bendZones.length !== geometry.bendStations.length) errors.push("BEND_ZONE count does not match source bend stations");
    if (bendAxes.length !== geometry.bendStations.length) errors.push("BEND_AXIS count does not match source bend stations");
    bendAxes.forEach((axis, index) => {
      const source = geometry.bendStations[index];
      if (source && (axis.x !== source.station || axis.yEnd !== drawing.width ||
          axis.angleDeg !== source.angleDeg || axis.direction !== source.direction)) {
        errors.push(`Bend axis ${index + 1} does not match the assumed source bend station`);
      }
    });
    bendZones.forEach((zone, index) => {
      const source = geometry.bendStations[index];
      if (source && (zone.xStart !== source.zoneStart || zone.xEnd !== source.zoneEnd ||
          zone.angleDeg !== source.angleDeg || zone.direction !== source.direction)) {
        errors.push(`Bend zone ${index + 1} does not match source bend station`);
      }
    });
  }
  if (blank) {
    const result = validateFlatPatternBlank(blank, geometry);
    if (!result.valid) errors.push("Supplied source blank is invalid");
    if (drawing.sourceBlankId !== blank.id) errors.push("Drawing source blank ID does not match");
    if (drawing.width !== blank.width) errors.push("Drawing width does not match source blank");
    if (cutEdges.length !== blank.cuttingContour.edges.length) errors.push("CUT_OUTER count does not match source blank");
    cutEdges.forEach((edge, index) => {
      const source = blank.cuttingContour.edges[index];
      if (source && (edge.start.x !== source.start.x || edge.start.y !== source.start.y ||
          edge.end.x !== source.end.x || edge.end.y !== source.end.y || edge.length !== source.length)) {
        errors.push(`CUT_OUTER edge ${index + 1} does not match source blank`);
      }
    });
  }
  return { valid: errors.length === 0, errors };
}
