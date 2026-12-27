import {
  GEOMETRY_TOLERANCE,
  type GeometryDocument,
  type GeometryValidationResult,
  type LineSegment
} from "./types";

const finitePoint = (point: { x: number; y: number }): boolean =>
  Number.isFinite(point.x) && Number.isFinite(point.y);

export function validateGeometryDocument(document: GeometryDocument): GeometryValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (document.schemaVersion !== 1) errors.push("Unsupported geometry schema version");
  if (document.unit !== "mm" || document.developedPath.unit !== "mm") errors.push("Unsupported geometry unit");
  if (document.developedPath.closed !== false) errors.push("V1 developed path must be open");
  if (!document.id.trim() || !document.developedPath.id.trim()) errors.push("Document and path IDs are required");

  const ids = [document.id, document.developedPath.id];
  const segments = document.developedPath.segments;
  if (segments.length === 0) errors.push("Developed path must contain at least one segment");

  let previousEnd: { x: number; y: number } | undefined;
  let measuredLength = 0;
  segments.forEach((segment: LineSegment, index) => {
    ids.push(segment.id);
    if (!segment.id.trim()) errors.push(`Segment ${index + 1} ID is required`);
    if (segment.kind !== "line") errors.push(`Segment ${index + 1} has unsupported geometry kind`);
    if (segment.role !== "straight" && segment.role !== "bend-allowance") {
      errors.push(`Segment ${index + 1} has invalid role`);
    }
    if (!Number.isInteger(segment.sourceIndex) || segment.sourceIndex < 0) {
      errors.push(`Segment ${index + 1} has invalid source index`);
    }
    if (!finitePoint(segment.start) || !finitePoint(segment.end)) {
      errors.push(`Segment ${index + 1} coordinates must be finite`);
      return;
    }
    if (!Number.isFinite(segment.length) || segment.length <= 0) {
      errors.push(`Segment ${index + 1} length must be positive and finite`);
    }
    if (Math.abs(segment.start.y) > GEOMETRY_TOLERANCE || Math.abs(segment.end.y) > GEOMETRY_TOLERANCE) {
      errors.push(`Segment ${index + 1} must lie on the developed X axis`);
    }
    if (segment.end.x <= segment.start.x) {
      errors.push(`Segment ${index + 1} must progress in the positive X direction`);
    }
    const coordinateLength = Math.hypot(
      segment.end.x - segment.start.x,
      segment.end.y - segment.start.y
    );
    if (Math.abs(coordinateLength - segment.length) > GEOMETRY_TOLERANCE) {
      errors.push(`Segment ${index + 1} length does not match its coordinates`);
    }
    if (previousEnd && (
      Math.abs(previousEnd.x - segment.start.x) > GEOMETRY_TOLERANCE ||
      Math.abs(previousEnd.y - segment.start.y) > GEOMETRY_TOLERANCE
    )) {
      errors.push(`Segment ${index + 1} is discontinuous from the previous segment`);
    }
    previousEnd = segment.end;
    measuredLength += segment.length;
  });

  if (!Number.isFinite(document.developedPath.totalLength) ||
      Math.abs(measuredLength - document.developedPath.totalLength) > GEOMETRY_TOLERANCE) {
    errors.push("Developed path total length does not match its segments");
  }
  if (previousEnd && Math.abs(previousEnd.x - document.developedPath.totalLength) > GEOMETRY_TOLERANCE) {
    errors.push("Developed path endpoint does not match total length");
  }

  const { straightSegments, bendAllowances, bendAnglesDeg, bendDirections } = document.source;
  const bendCount = bendAllowances.length;
  if (document.source.calculationMode !== "tangent-to-tangent") errors.push("Unsupported source calculation mode");
  if (straightSegments.length !== bendCount + 1) errors.push("Source topology requires one more straight segment than bends");
  if (bendAnglesDeg.length !== bendCount || bendDirections.length !== bendCount) {
    errors.push("Source bend arrays must have matching lengths");
  }
  if (document.bendStations.length !== bendCount) errors.push("Bend station count does not match source bends");

  document.bendStations.forEach((station, index) => {
    ids.push(station.id);
    if (!station.id.trim()) errors.push(`Bend station ${index + 1} ID is required`);
    if (station.bendIndex !== index) errors.push(`Bend station ${index + 1} has invalid bend index`);
    if (![station.zoneStart, station.zoneEnd, station.station, station.bendAllowance, station.angleDeg].every(Number.isFinite)) {
      errors.push(`Bend station ${index + 1} values must be finite`);
      return;
    }
    if (station.zoneEnd <= station.zoneStart || station.bendAllowance <= 0) {
      errors.push(`Bend station ${index + 1} must have a positive bend zone`);
    }
    if (Math.abs((station.zoneEnd - station.zoneStart) - station.bendAllowance) > GEOMETRY_TOLERANCE) {
      errors.push(`Bend station ${index + 1} zone does not match bend allowance`);
    }
    if (Math.abs(station.station - (station.zoneStart + station.zoneEnd) / 2) > GEOMETRY_TOLERANCE) {
      errors.push(`Bend station ${index + 1} is not at the bend-zone midpoint`);
    }
    if (station.zoneStart < 0 || station.zoneEnd > document.developedPath.totalLength + GEOMETRY_TOLERANCE) {
      errors.push(`Bend station ${index + 1} lies outside the developed path`);
    }
    if (station.angleDeg <= 0 || station.angleDeg > 180) errors.push(`Bend station ${index + 1} angle is invalid`);
    if (!["up", "down", "unspecified"].includes(station.direction)) errors.push(`Bend station ${index + 1} direction is invalid`);
    const allowanceSegment = segments[index * 2 + 1];
    if (!allowanceSegment ||
        Math.abs(station.zoneStart - allowanceSegment.start.x) > GEOMETRY_TOLERANCE ||
        Math.abs(station.zoneEnd - allowanceSegment.end.x) > GEOMETRY_TOLERANCE) {
      errors.push(`Bend station ${index + 1} does not match its bend-allowance segment`);
    }
    if (station.bendAllowance !== bendAllowances[index] || station.angleDeg !== bendAnglesDeg[index] ||
        station.direction !== bendDirections[index]) {
      errors.push(`Bend station ${index + 1} does not match source data`);
    }
  });

  if (segments.length > 0 && segments.length !== straightSegments.length + bendCount) {
    errors.push("Developed path segment count does not match source topology");
  }
  if (new Set(ids).size !== ids.length) errors.push("Geometry entity IDs must be unique");

  let expectedSegmentIndex = 0;
  let expectedX = 0;
  straightSegments.forEach((length, index) => {
    const segment = segments[expectedSegmentIndex++];
    if (!segment) return;
    if (segment.role !== "straight" || segment.sourceIndex !== index ||
        Math.abs(segment.length - length) > GEOMETRY_TOLERANCE ||
        Math.abs(segment.start.x - expectedX) > GEOMETRY_TOLERANCE) {
      errors.push(`Straight segment ${index + 1} does not match source data`);
    }
    expectedX += length;
    if (index < bendCount) {
      const allowanceSegment = segments[expectedSegmentIndex++];
      const allowance = bendAllowances[index];
      if (!allowanceSegment || allowanceSegment.role !== "bend-allowance" ||
          allowanceSegment.sourceIndex !== index ||
          Math.abs(allowanceSegment.length - allowance) > GEOMETRY_TOLERANCE ||
          Math.abs(allowanceSegment.start.x - expectedX) > GEOMETRY_TOLERANCE) {
        errors.push(`Bend allowance segment ${index + 1} does not match source data`);
      }
      expectedX += allowance;
    }
  });
  if (Math.abs(expectedX - document.developedPath.totalLength) > GEOMETRY_TOLERANCE) {
    errors.push("Source dimensions do not sum to developed path total length");
  }
  if (straightSegments.some((value) => !Number.isFinite(value) || value <= 0) ||
      bendAllowances.some((value) => !Number.isFinite(value) || value <= 0)) {
    errors.push("Source lengths and bend allowances must be positive and finite");
  }
  if (bendAnglesDeg.some((value) => !Number.isFinite(value) || value <= 0 || value > 180)) {
    errors.push("Source bend angles must be greater than 0 and no more than 180 degrees");
  }

  return { valid: errors.length === 0, errors, warnings };
}
