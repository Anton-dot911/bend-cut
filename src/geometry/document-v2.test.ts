import { describe, expect, it } from "vitest";
import { buildDrawingDocument, buildDrawingDocumentV2, validateDrawingDocument } from "./document";
import type { PartContourSet } from "./contours";

const part: PartContourSet = {
  schemaVersion: 1, id: "part-v2", unit: "mm",
  contours: [
    { id: "outer-v2", role: "outer", vertices: [{x:0,y:0},{x:100,y:0},{x:100,y:60},{x:0,y:60}] },
    { id: "slot-v2", role: "inner", vertices: [{x:10,y:10},{x:20,y:10},{x:20,y:20},{x:10,y:20}] }
  ]
};
const holes = [
  { id: "circle-1", kind: "circle-hole" as const, center: {x:40,y:30}, radius: 5 },
  { id: "circle-2", kind: "circle-hole" as const, center: {x:70,y:30}, radius: 3 }
];

describe("DrawingDocument V2 exact circular holes", () => {
  it("builds a V2 document with exact circle cutting entities", () => {
    const document = buildDrawingDocumentV2(part, holes, [], "doc-v2");
    expect(document.schemaVersion).toBe(2);
    expect(document.circularHoles).toEqual(holes);
    expect(document.cuttingGeometry.layers.CUT_CIRCLES).toEqual([
      {id:"circle-1",kind:"circle",center:{x:40,y:30},radius:5},
      {id:"circle-2",kind:"circle",center:{x:70,y:30},radius:3}
    ]);
    expect(validateDrawingDocument(document).valid).toBe(true);
  });
  it("preserves polygon-only V1 documents without migration", () => {
    const v1 = buildDrawingDocument(part, [], "doc-v1");
    expect(v1.schemaVersion).toBe(1);
    expect("circularHoles" in v1).toBe(false);
    expect(validateDrawingDocument(v1).valid).toBe(true);
  });
  it("rejects a circular hole that overlaps or contains a polygon opening", () => {
    expect(() => buildDrawingDocumentV2(part, [
      {id:"bad-hole",kind:"circle-hole",center:{x:15,y:15},radius:2}
    ], [], "doc-bad")).toThrow(/polygon opening/);
    expect(() => buildDrawingDocumentV2(part, [
      {id:"enclosing-hole",kind:"circle-hole",center:{x:25,y:15},radius:10}
    ], [], "doc-enclosing")).toThrow(/polygon opening/);
  });
  it("rejects circles outside or touching the outer boundary", () => {
    expect(() => buildDrawingDocumentV2(part, [
      {id:"bad-hole",kind:"circle-hole",center:{x:4,y:30},radius:4}
    ])).toThrow(/outer contour/);
  });
  it("rejects overlapping or touching circles", () => {
    expect(() => buildDrawingDocumentV2(part, [
      {id:"a",kind:"circle-hole",center:{x:40,y:30},radius:5},
      {id:"b",kind:"circle-hole",center:{x:50,y:30},radius:5}
    ])).toThrow(/overlap or touch/);
  });
  it("rejects duplicate IDs across circles and document entities", () => {
    const document = buildDrawingDocumentV2(part, holes, [], "doc-duplicate");
    document.circularHoles[0].id = "outer-v2";
    expect(validateDrawingDocument(document).valid).toBe(false);
  });
  it("rejects altered cutting circles that no longer match the source", () => {
    const document = buildDrawingDocumentV2(part, holes, [], "doc-cut-mismatch");
    document.cuttingGeometry.layers.CUT_CIRCLES[0].radius = 99;
    expect(validateDrawingDocument(document).valid).toBe(false);
  });
  it("rejects unsupported or malformed V2 runtime data", () => {
    const document = buildDrawingDocumentV2(part, holes, [], "doc-malformed");
    const malformed = {...document, circularHoles: null} as never;
    expect(() => validateDrawingDocument(malformed)).not.toThrow();
    expect(validateDrawingDocument(malformed).valid).toBe(false);
  });
});
