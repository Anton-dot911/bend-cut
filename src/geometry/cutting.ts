import { validatePartContourSet, validatePolygonContour } from "./contours";
import type { PartContourSet, PolygonContour } from "./contours";
import { validateCircularHolesAgainstPart } from "./curves";
import type { CircularHole } from "./curves";
import type { Point2D } from "./types";

export interface CuttingContourPath {
  id: string;
  role: "outer" | "inner";
  closed: true;
  vertices: Point2D[];
}
export interface CuttingGeometry {
  schemaVersion: 1;
  id: string;
  unit: "mm";
  sourceContourSetId: string;
  layers: {
    CUT_OUTER: CuttingContourPath;
    CUT_INNER: CuttingContourPath[];
  };
}
export interface CircularCuttingPath {
  id: string;
  kind: "circle";
  center: Point2D;
  radius: number;
}
export interface CuttingGeometryV2 extends Omit<CuttingGeometry, "schemaVersion" | "layers"> {
  schemaVersion: 2;
  layers: {
    CUT_OUTER: CuttingContourPath;
    CUT_INNER: CuttingContourPath[];
    /** Exact circles; never tessellated into polygon paths for manufacturing. */
    CUT_CIRCLES: CircularCuttingPath[];
  };
}
export interface CuttingGeometryValidationResult { valid: boolean; errors: string[] }

function toCuttingPath(contour: PolygonContour): CuttingContourPath {
  return {
    id: contour.id,
    role: contour.role,
    closed: true,
    vertices: contour.vertices.map(({ x, y }) => ({ x, y }))
  };
}

/** Converts a validated polygon part into cutting-only vector paths. */
export function buildCuttingGeometry(
  source: PartContourSet,
  cuttingGeometryId = "cutting-geometry-v1"
): CuttingGeometry {
  const sourceValidation = validatePartContourSet(source);
  if (!sourceValidation.valid) {
    throw new Error(`Source contour set is invalid: ${sourceValidation.errors.join("; ")}`);
  }
  const outer = source.contours.find(contour => contour.role === "outer");
  if (!outer) throw new Error("Source contour set has no outer contour");
  const result: CuttingGeometry = {
    schemaVersion: 1, id: cuttingGeometryId, unit: "mm", sourceContourSetId: source.id,
    layers: {
      CUT_OUTER: toCuttingPath(outer),
      CUT_INNER: source.contours.filter(contour => contour.role === "inner").map(toCuttingPath)
    }
  };
  const validation = validateCuttingGeometry(result, source);
  if (!validation.valid) throw new Error(`Generated cutting geometry failed validation: ${validation.errors.join("; ")}`);
  return result;
}

/** V2 preserves exact circular cuts as center/radius entities, not polygon samples. */
export function buildCuttingGeometryV2(
  source: PartContourSet,
  circularHoles: CircularHole[],
  cuttingGeometryId = "cutting-geometry-v2"
): CuttingGeometryV2 {
  const base = buildCuttingGeometry(source, cuttingGeometryId);
  const result: CuttingGeometryV2 = {
    schemaVersion: 2,
    id: base.id,
    unit: "mm",
    sourceContourSetId: base.sourceContourSetId,
    layers: {
      CUT_OUTER: base.layers.CUT_OUTER,
      CUT_INNER: base.layers.CUT_INNER,
      CUT_CIRCLES: circularHoles.map(hole => ({
        id: hole.id, kind: "circle", center: { ...hole.center }, radius: hole.radius
      }))
    }
  };
  const validation = validateCuttingGeometryV2(result, source, circularHoles);
  if (!validation.valid) throw new Error(`Generated V2 cutting geometry failed validation: ${validation.errors.join("; ")}`);
  return result;
}

export function validateCuttingGeometry(
  geometry: CuttingGeometry,
  source?: PartContourSet
): CuttingGeometryValidationResult {
  const errors: string[] = [];
  if (!geometry || typeof geometry !== "object" || Array.isArray(geometry)) {
    return { valid: false, errors: ["Cutting geometry must be an object"] };
  }
  if (geometry.schemaVersion !== 1) errors.push("Unsupported cutting geometry schema version");
  if (geometry.unit !== "mm") errors.push("Unsupported cutting geometry unit");
  if (typeof geometry.id !== "string" || !geometry.id.trim() ||
      typeof geometry.sourceContourSetId !== "string" || !geometry.sourceContourSetId.trim()) {
    errors.push("Cutting geometry and source IDs are required");
  }
  if (!geometry.layers || typeof geometry.layers !== "object" || Array.isArray(geometry.layers)) {
    return { valid: false, errors: [...errors, "Cutting layers are required"] };
  }
  const outer = geometry.layers.CUT_OUTER, inner = geometry.layers.CUT_INNER;
  if (!outer || typeof outer !== "object" || Array.isArray(outer)) {
    errors.push("CUT_OUTER layer must contain exactly one outer path");
  } else {
    if (outer.role !== "outer" || outer.closed !== true || typeof outer.id !== "string" || !outer.id.trim()) {
      errors.push("CUT_OUTER path has invalid role, closure, or ID");
    }
    const result = validatePolygonContour({ id: outer.id, role: "outer", vertices: outer.vertices });
    errors.push(...result.errors.map(error => `CUT_OUTER: ${error}`));
  }
  if (!Array.isArray(inner)) errors.push("CUT_INNER layer must be an array");
  else inner.forEach((path, index) => {
    if (!path || typeof path !== "object" || Array.isArray(path)) {
      errors.push(`CUT_INNER path ${index + 1} must be an object`);
      return;
    }
    if (path.role !== "inner" || path.closed !== true || typeof path.id !== "string" || !path.id.trim()) {
      errors.push(`CUT_INNER path ${index + 1} has invalid role, closure, or ID`);
    }
    const result = validatePolygonContour({ id: path.id, role: "inner", vertices: path.vertices });
    errors.push(...result.errors.map(error => `CUT_INNER path ${index + 1}: ${error}`));
  });
  const ids = [geometry.id, geometry.sourceContourSetId];
  if (outer && typeof outer.id === "string") ids.push(outer.id);
  if (Array.isArray(inner)) for (const path of inner) if (path && typeof path.id === "string") ids.push(path.id);
  if (ids.some(id => !id.trim()) || new Set(ids).size !== ids.length) errors.push("Cutting geometry entity IDs must be non-empty and unique");

  if (source) {
    const sourceValidation = validatePartContourSet(source);
    if (!sourceValidation.valid) errors.push("Supplied source contour set is invalid");
    if (geometry.sourceContourSetId !== source.id) errors.push("Cutting geometry source ID does not match");
    if (sourceValidation.valid && outer && Array.isArray(inner)) {
      const sourceOuter = source.contours.find(contour => contour.role === "outer");
      const sourceInner = source.contours.filter(contour => contour.role === "inner");
      if (sourceOuter && !samePath(outer, sourceOuter)) errors.push("CUT_OUTER path does not match source outer contour");
      if (inner.length !== sourceInner.length) errors.push("CUT_INNER count does not match source inner contours");
      inner.forEach((path, index) => {
        if (sourceInner[index] && !samePath(path, sourceInner[index])) errors.push(`CUT_INNER path ${index + 1} does not match source inner contour`);
      });
    }
  }
  return { valid: errors.length === 0, errors };
}

/** Validates exact circular entities and their one-to-one correspondence to document source holes. */
export function validateCuttingGeometryV2(
  geometry: CuttingGeometryV2,
  source: PartContourSet,
  sourceCircularHoles: CircularHole[]
): CuttingGeometryValidationResult {
  if (!geometry || typeof geometry !== "object" || Array.isArray(geometry)) {
    return { valid: false, errors: ["V2 cutting geometry must be an object"] };
  }
  const errors: string[] = [];
  if (geometry.schemaVersion !== 2) errors.push("Unsupported V2 cutting geometry schema version");
  if (!geometry.layers || typeof geometry.layers !== "object" || !Array.isArray(geometry.layers.CUT_CIRCLES)) {
    return { valid: false, errors: [...errors, "CUT_CIRCLES layer must be an array"] };
  }
  const base: CuttingGeometry = {
    schemaVersion: 1, id: geometry.id, unit: geometry.unit, sourceContourSetId: geometry.sourceContourSetId,
    layers: { CUT_OUTER: geometry.layers.CUT_OUTER, CUT_INNER: geometry.layers.CUT_INNER }
  };
  const baseValidation = validateCuttingGeometry(base, source);
  errors.push(...baseValidation.errors);
  const circles = geometry.layers.CUT_CIRCLES;
  const holes: CircularHole[] = circles.map(circle => {
    const raw = circle as CircularCuttingPath | null;
    return {
      id: typeof raw?.id === "string" ? raw.id : "",
      kind: "circle-hole",
      center: raw?.center as Point2D,
      radius: typeof raw?.radius === "number" ? raw.radius : NaN
    };
  });
  const holeValidation = validateCircularHolesAgainstPart(source, holes);
  errors.push(...holeValidation.errors);
  if (!Array.isArray(sourceCircularHoles)) errors.push("Source circular holes must be an array");
  else {
    if (circles.length !== sourceCircularHoles.length) errors.push("CUT_CIRCLES count does not match source circular holes");
    circles.forEach((circle, index) => {
      const sourceHole = sourceCircularHoles[index];
      if (!circle || !sourceHole || circle.id !== sourceHole.id || circle.kind !== "circle" ||
          circle.radius !== sourceHole.radius || circle.center?.x !== sourceHole.center?.x ||
          circle.center?.y !== sourceHole.center?.y) {
        errors.push(`CUT_CIRCLES entity ${index + 1} does not match its source circular hole`);
      }
    });
  }
  const ids = [geometry.id, geometry.sourceContourSetId,
    geometry.layers.CUT_OUTER?.id, ...(Array.isArray(geometry.layers.CUT_INNER) ? geometry.layers.CUT_INNER.map(path => path?.id) : []),
    ...circles.map(circle => circle?.id)];
  if (ids.some(id => typeof id !== "string" || !id.trim()) || new Set(ids).size !== ids.length) {
    errors.push("V2 cutting entity IDs must be non-empty and unique");
  }
  return { valid: errors.length === 0, errors };
}

function samePath(path: CuttingContourPath, source: PolygonContour): boolean {
  return !!path && typeof path === "object" && typeof path.id === "string" && path.id === source.id &&
    path.role === source.role && path.closed === true && Array.isArray(path.vertices) &&
    path.vertices.length === source.vertices.length &&
    path.vertices.every((point, index) => !!point && typeof point === "object" &&
      point.x === source.vertices[index].x && point.y === source.vertices[index].y);
}
