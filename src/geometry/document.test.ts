import { describe, expect, it } from "vitest";
import { buildDrawingDocument, validateDrawingDocument } from "./document";
import type { DrawingEntity } from "./document";
import type { PartContourSet } from "./contours";

const source: PartContourSet = {
  schemaVersion: 1, id: "part-1", unit: "mm",
  contours: [{ id: "outer-1", role: "outer", vertices: [
    { x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 60 }, { x: 0, y: 60 }
  ] }, { id: "hole-1", role: "inner", vertices: [
    { x: 10, y: 10 }, { x: 20, y: 10 }, { x: 20, y: 20 }, { x: 10, y: 20 }
  ] }]
};

const entities: DrawingEntity[] = [
  { id: "bend-1", kind: "bend-line", start: { x: 30, y: 0 }, end: { x: 30, y: 60 },
    angleDeg: 90, direction: "down", source: { type: "manual", id: "operator-1" } },
  { id: "dim-1", kind: "dimension", start: { x: 0, y: 0 }, end: { x: 100, y: 0 },
    offset: -12, label: "100" },
  { id: "note-1", kind: "note", position: { x: 40, y: 30 }, text: "Deburr edges" }
];

describe("canonical drawing document", () => {
  it("composes cutting contours and separate drawing-only entities", () => {
    const document = buildDrawingDocument(source, entities, "doc-1");
    expect(document.cuttingGeometry.layers.CUT_INNER).toHaveLength(1);
    expect(document.drawingEntities).toEqual(entities);
    expect(Object.keys(document.cuttingGeometry.layers).sort()).toEqual(["CUT_INNER", "CUT_OUTER"]);
    expect(validateDrawingDocument(document).valid).toBe(true);
  });

  it("supports a contour-only document", () => {
    const document = buildDrawingDocument(source, [], "doc-2");
    expect(document.drawingEntities).toEqual([]);
    expect(validateDrawingDocument(document).valid).toBe(true);
  });

  it("rejects duplicate IDs across document and drawing entities", () => {
    const document = buildDrawingDocument(source, entities, "doc-3");
    document.drawingEntities[0].id = "outer-1";
    expect(validateDrawingDocument(document).valid).toBe(false);
  });

  it("rejects zero-length lines and malformed notes", () => {
    const document = buildDrawingDocument(source, entities, "doc-4");
    const malformed = { ...document, drawingEntities: [
      { id: "bad-line", kind: "bend-line", start: { x: 1, y: 1 }, end: { x: 1, y: 1 },
        direction: "down", source: { type: "manual", id: "operator" } },
      { id: "bad-note", kind: "note", position: { x: NaN, y: 0 }, text: "" }
    ] } as never;
    expect(() => validateDrawingDocument(malformed)).not.toThrow();
    expect(validateDrawingDocument(malformed).valid).toBe(false);
  });

  it("rejects a cutting payload that no longer corresponds to the contour set", () => {
    const document = buildDrawingDocument(source, [], "doc-5");
    document.cuttingGeometry.layers.CUT_OUTER.vertices[1].x = 101;
    expect(validateDrawingDocument(document).valid).toBe(false);
  });

  it("copies source and drawing entity coordinates", () => {
    const document = buildDrawingDocument(source, entities, "doc-6");
    document.contourSet.contours[0].vertices[0].x = 999;
    expect(source.contours[0].vertices[0].x).toBe(0);
    const firstEntity = document.drawingEntities[0];
    if (firstEntity.kind !== "bend-line") throw new Error("Expected first entity to be a bend line");
    firstEntity.start.x = 999;
    expect(entities[0].kind === "bend-line" && entities[0].start.x).toBe(30);
  });
});
