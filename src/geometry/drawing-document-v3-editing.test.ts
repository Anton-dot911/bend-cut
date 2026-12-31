import { describe, expect, it } from "vitest";
import {
  buildDrawingDocumentV3,
  getDerivedGeometryStatus
} from "./document";
import type { AnalyticContourSet, AnalyticContourSegment } from "./analytic-contours";
import {
  recomputeDrawingDocumentV3,
  replaceDrawingDocumentV3ContourSegments
} from "./drawing-document-v3-editing";
import {
  createDrawingDocumentRepository,
  type DrawingDocumentStorage
} from "../storage/drawing-document-repository";

const sourceSet: AnalyticContourSet = {
  schemaVersion: 1, id: "part", unit: "mm",
  contours: [{
    id: "outer", role: "outer", segments: [
      {id:"a",kind:"line",start:{x:0,y:0},end:{x:100,y:0}},
      {id:"b",kind:"line",start:{x:100,y:0},end:{x:100,y:60}},
      {id:"c",kind:"line",start:{x:100,y:60},end:{x:0,y:60}},
      {id:"d",kind:"line",start:{x:0,y:60},end:{x:0,y:0}}
    ]
  }]
};
const wider: AnalyticContourSegment[] = [
  {id:"a",kind:"line",start:{x:0,y:0},end:{x:110,y:0}},
  {id:"b",kind:"line",start:{x:110,y:0},end:{x:110,y:60}},
  {id:"c",kind:"line",start:{x:110,y:60},end:{x:0,y:60}},
  {id:"d",kind:"line",start:{x:0,y:60},end:{x:0,y:0}}
];
function memoryStorage(): DrawingDocumentStorage {
  const records = new Map<string, unknown>();
  return {
    async list() { return [...records.values()].map(value => structuredClone(value)); },
    async get(id) { const value = records.get(id); return value === undefined ? undefined : structuredClone(value); },
    async put(document) { records.set(document.id, structuredClone(document)); },
    async delete(id) { records.delete(id); }
  };
}

describe("DrawingDocument V3 edit and explicit recompute", () => {
  it("returns an immutable stale document candidate after a valid source edit", () => {
    const original = buildDrawingDocumentV3(sourceSet, [], [], "doc-edit");
    const before = structuredClone(original);
    const result = replaceDrawingDocumentV3ContourSegments(original, "outer", wider);

    expect(result.valid).toBe(true);
    expect(result.derivedGeometryStatus).toBe("STALE");
    expect(result.document?.analyticContourSet.contours[0].segments).toEqual(wider);
    expect(getDerivedGeometryStatus(result.document!).status).toBe("STALE");
    expect(original).toEqual(before);
    expect(result.document?.cuttingGeometry).toEqual(original.cuttingGeometry);
  });

  it("rejects invalid edited geometry without changing the source", () => {
    const original = buildDrawingDocumentV3(sourceSet, [], [], "doc-invalid-edit");
    const before = structuredClone(original);
    const disconnected = structuredClone(wider);
    (disconnected[1] as Extract<AnalyticContourSegment, {kind:"line"}>).start.x = 109;

    const result = replaceDrawingDocumentV3ContourSegments(original, "outer", disconnected);
    expect(result.valid).toBe(false);
    expect(result.document).toBeUndefined();
    expect(result.errors.join(" ")).toMatch(/connected|disconnected/i);
    expect(original).toEqual(before);
  });

  it("recomputes stale cutting geometry only when explicitly requested", () => {
    const original = buildDrawingDocumentV3(sourceSet, [], [], "doc-recompute");
    const edited = replaceDrawingDocumentV3ContourSegments(original, "outer", wider);
    if (!edited.document) throw new Error("Expected edited document candidate");

    const beforeRecompute = structuredClone(edited.document);
    const result = recomputeDrawingDocumentV3(edited.document);

    expect(result.valid).toBe(true);
    expect(result.derivedGeometryStatus).toBe("VALID");
    expect(getDerivedGeometryStatus(result.document!).status).toBe("VALID");
    expect(result.document?.id).toBe(original.id);
    expect(result.document?.analyticContourSet.contours[0].segments).toEqual(wider);
    expect(result.document?.cuttingGeometry).not.toEqual(original.cuttingGeometry);
    expect(edited.document).toEqual(beforeRecompute);
    expect(original.analyticContourSet).toEqual(sourceSet);
  });

  it("refuses to recompute invalid source geometry", () => {
    const original = buildDrawingDocumentV3(sourceSet, [], [], "doc-invalid-source");
    const invalid = structuredClone(original);
    const first = invalid.analyticContourSet.contours[0].segments[0];
    if (first.kind !== "line") throw new Error("Expected line");
    first.end.x = Number.NaN;

    const result = recomputeDrawingDocumentV3(invalid);
    expect(result.valid).toBe(false);
    expect(result.document).toBeUndefined();
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it("allows persistence only after explicit recompute", async () => {
    const repository = createDrawingDocumentRepository(memoryStorage());
    const original = buildDrawingDocumentV3(sourceSet, [], [], "doc-save-gate");
    const edited = replaceDrawingDocumentV3ContourSegments(original, "outer", wider);
    if (!edited.document) throw new Error("Expected edited document candidate");

    await expect(repository.save(edited.document)).rejects.toThrow(/stale derived geometry/i);
    expect(await repository.list()).toEqual([]);

    const recomputed = recomputeDrawingDocumentV3(edited.document);
    if (!recomputed.document) throw new Error("Expected recomputed document");
    await repository.save(recomputed.document);
    expect(await repository.get(original.id)).toEqual(recomputed.document);
  });

  it("rejects V1/V2 inputs rather than changing legacy document schemas", () => {
    const result = replaceDrawingDocumentV3ContourSegments(
      { schemaVersion: 2 } as never,
      "outer",
      wider
    );
    expect(result.valid).toBe(false);
    expect(result.errors.join(" ")).toMatch(/V3/);
  });
});
