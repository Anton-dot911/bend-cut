import { describe, expect, it } from "vitest";
import {
  buildDrawingDocument,
  buildDrawingDocumentV2,
  buildDrawingDocumentV3,
  getDerivedGeometryStatus,
  validateDrawingDocument
} from "./document";
import type { AnalyticContourSet } from "./analytic-contours";
import type { PartContourSet } from "./contours";

const polygon: PartContourSet = {
  schemaVersion: 1, id: "legacy-part", unit: "mm",
  contours: [{ id: "legacy-outer", role: "outer", vertices: [
    {x:0,y:0},{x:100,y:0},{x:100,y:60},{x:0,y:60}
  ] }]
};
const analytic: AnalyticContourSet = {
  schemaVersion: 1, id: "analytic-part", unit: "mm",
  contours: [{ id: "outer", role: "outer", segments: [
    {id:"s1",kind:"line",start:{x:0,y:0},end:{x:100,y:0}},
    {id:"s2",kind:"line",start:{x:100,y:0},end:{x:100,y:60}},
    {id:"s3",kind:"line",start:{x:100,y:60},end:{x:0,y:60}},
    {id:"s4",kind:"line",start:{x:0,y:60},end:{x:0,y:0}}
  ] }]
};
const holes = [{id:"hole-1",kind:"circle-hole" as const,center:{x:40,y:30},radius:5}];

describe("DrawingDocument V3 analytic geometry", () => {
  it("stores exact analytic LINE/ARC and CIRCLE source geometry", () => {
    const document = buildDrawingDocumentV3(analytic, holes, [], "doc-v3");
    expect(document.schemaVersion).toBe(3);
    expect(document.analyticContourSet).toEqual(analytic);
    expect(document.cuttingGeometry.contours[0].segments[0]).toEqual({
      id:"cut:analytic-part:s1",sourceSegmentId:"s1",kind:"LINE",start:{x:0,y:0},end:{x:100,y:0}
    });
    expect(document.cuttingGeometry.circles[0]).toEqual({
      id:"cut:analytic-part:hole-1",sourceCircleId:"hole-1",center:{x:40,y:30},radius:5
    });
    expect(validateDrawingDocument(document).valid).toBe(true);
    expect(getDerivedGeometryStatus(document)).toEqual({ status: "VALID", errors: [] });
  });

  it("rejects a circle that touches the analytic outer boundary", () => {
    expect(() => buildDrawingDocumentV3(analytic, [
      {id:"edge-hole",kind:"circle-hole",center:{x:5,y:30},radius:5}
    ])).toThrow(/outer contour/);
  });

  it("classifies derived geometry as stale after a source geometry edit", () => {
    const document = buildDrawingDocumentV3(analytic, holes, [], "doc-stale");
    const firstSegment = document.analyticContourSet.contours[0].segments[0];
    if (firstSegment.kind !== "line") throw new Error("Expected first segment to be a line");
    firstSegment.end.x = 101;
    const nextSegment = document.analyticContourSet.contours[0].segments[1];
    if (nextSegment.kind !== "line") throw new Error("Expected second segment to be a line");
    nextSegment.start.x = 101;
    expect(validateDrawingDocument(document).valid).toBe(false);
    expect(getDerivedGeometryStatus(document).status).toBe("STALE");
  });

  it("classifies changed derived payload as stale without repairing it", () => {
    const document = buildDrawingDocumentV3(analytic, holes, [], "doc-derived-stale");
    const derivedSegment = document.cuttingGeometry.contours[0].segments[0];
    if (derivedSegment.kind !== "LINE") throw new Error("Expected derived LINE segment");
    derivedSegment.start.x = 1;
    const original = structuredClone(document.cuttingGeometry);
    expect(getDerivedGeometryStatus(document).status).toBe("STALE");
    expect(document.cuttingGeometry).toEqual(original);
  });

  it("classifies invalid source geometry separately from stale derived geometry", () => {
    const document = buildDrawingDocumentV3(analytic, [], [], "doc-invalid-source");
    const firstSegment = document.analyticContourSet.contours[0].segments[0];
    if (firstSegment.kind !== "line") throw new Error("Expected first segment to be a line");
    firstSegment.end.x = Number.NaN;
    expect(getDerivedGeometryStatus(document).status).toBe("INVALID");
  });

  it("retains V1 and V2 document construction and validation", () => {
    const v1 = buildDrawingDocument(polygon, [], "doc-v1-compat");
    const v2 = buildDrawingDocumentV2(polygon, holes, [], "doc-v2-compat");
    expect(validateDrawingDocument(v1).valid).toBe(true);
    expect(validateDrawingDocument(v2).valid).toBe(true);
    expect(getDerivedGeometryStatus(v1).status).toBe("VALID");
    expect(getDerivedGeometryStatus(v2).status).toBe("VALID");
    expect(v1.schemaVersion).toBe(1);
    expect(v2.schemaVersion).toBe(2);
  });

  it("rejects malformed V3 circular-hole data without throwing", () => {
    const document = buildDrawingDocumentV3(analytic, [], [], "doc-malformed");
    const malformed = {...document, circularHoles: null} as never;
    expect(() => validateDrawingDocument(malformed)).not.toThrow();
    expect(validateDrawingDocument(malformed).valid).toBe(false);
    expect(getDerivedGeometryStatus(malformed).status).toBe("INVALID");
  });
});
