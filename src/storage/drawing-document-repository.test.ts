import { describe, expect, it } from "vitest";
import { buildDrawingDocument, buildDrawingDocumentV3 } from "../geometry/document";
import type { AnalyticContourSet } from "../geometry/analytic-contours";
import type { PartContourSet } from "../geometry/contours";
import { createDrawingDocumentRepository, type DrawingDocumentStorage } from "./drawing-document-repository";

const contour: PartContourSet = {
  schemaVersion: 1, id: "part-1", unit: "mm",
  contours: [{ id: "outer-1", role: "outer", vertices: [
    { x: 0, y: 0 }, { x: 80, y: 0 }, { x: 80, y: 40 }, { x: 0, y: 40 }
  ] }]
};
function memoryStorage(): DrawingDocumentStorage {
  const records = new Map<string, unknown>();
  return {
    async list() { return [...records.values()].map(value => structuredClone(value)); },
    async get(id) { const value = records.get(id); return value === undefined ? undefined : structuredClone(value); },
    async put(document) { records.set(document.id, structuredClone(document)); },
    async delete(id) { records.delete(id); }
  };
}
const makeDocument = (id: string) => buildDrawingDocument(contour, [], id);
const analytic: AnalyticContourSet = {
  schemaVersion: 1, id: "analytic-storage-part", unit: "mm",
  contours: [{ id: "analytic-storage-outer", role: "outer", segments: [
    {id:"as1",kind:"line",start:{x:0,y:0},end:{x:80,y:0}},
    {id:"as2",kind:"line",start:{x:80,y:0},end:{x:80,y:40}},
    {id:"as3",kind:"line",start:{x:80,y:40},end:{x:0,y:40}},
    {id:"as4",kind:"line",start:{x:0,y:40},end:{x:0,y:0}}
  ] }]
};

describe("drawing document repository", () => {
  it("saves, lists, and reopens a valid document", async () => {
    const repository = createDrawingDocumentRepository(memoryStorage()), document = makeDocument("doc-b");
    await repository.save(document);
    expect(await repository.get("doc-b")).toEqual(document);
    expect((await repository.list()).map(item => item.id)).toEqual(["doc-b"]);
  });
  it("isolates stored records from caller mutations", async () => {
    const repository = createDrawingDocumentRepository(memoryStorage()), document = makeDocument("doc-copy");
    await repository.save(document);
    document.contourSet.contours[0].vertices[0].x = 500;
    const stored = await repository.get("doc-copy");
    if (!stored || stored.schemaVersion !== 1) throw new Error("Expected stored V1 document");
    expect(stored.contourSet.contours[0].vertices[0].x).toBe(0);
    const reopened = await repository.get("doc-copy");
    if (!reopened || reopened.schemaVersion !== 1) throw new Error("Expected stored V1 document");
    reopened.contourSet.contours[0].vertices[0].x = 900;
    const reopenedAgain = await repository.get("doc-copy");
    if (!reopenedAgain || reopenedAgain.schemaVersion !== 1) throw new Error("Expected stored V1 document");
    expect(reopenedAgain.contourSet.contours[0].vertices[0].x).toBe(0);
  });
  it("rejects invalid documents before writing", async () => {
    const repository = createDrawingDocumentRepository(memoryStorage()), invalid = makeDocument("doc-invalid");
    invalid.contourSet.contours[0].vertices[1].x = 0;
    await expect(repository.save(invalid)).rejects.toThrow("Cannot save invalid drawing document");
    expect(await repository.list()).toEqual([]);
  });
  it("rejects corrupted persisted records and unsupported schemas", async () => {
    const storage = memoryStorage(), repository = createDrawingDocumentRepository(storage), invalid = makeDocument("doc-corrupt");
    invalid.schemaVersion = 2 as 1;
    await storage.put(invalid);
    await expect(repository.get("doc-corrupt")).rejects.toThrow("Unsupported drawing document schema version");
    await expect(repository.list()).rejects.toThrow("Unsupported drawing document schema version");
  });
  it("returns undefined for missing records and deletes existing records", async () => {
    const repository = createDrawingDocumentRepository(memoryStorage());
    expect(await repository.get("missing")).toBeUndefined();
    await repository.save(makeDocument("doc-delete"));
    await repository.delete("doc-delete");
    expect(await repository.get("doc-delete")).toBeUndefined();
  });
  it("persists and reopens V3 analytic documents without changing schema", async () => {
    const repository = createDrawingDocumentRepository(memoryStorage());
    const document = buildDrawingDocumentV3(analytic, [], [], "doc-v3-storage");
    await repository.save(document);
    const reopened = await repository.get(document.id);
    expect(reopened).toEqual(document);
    expect(reopened?.schemaVersion).toBe(3);
  });
  it("reads stale V3 records without changing stored geometry, but refuses to save them", async () => {
    const storage = memoryStorage(), repository = createDrawingDocumentRepository(storage);
    const document = buildDrawingDocumentV3(analytic, [], [], "doc-stale-read");
    const first = document.analyticContourSet.contours[0].segments[0];
    if (first.kind !== "line") throw new Error("Expected line");
    first.end.x = 81;
    const staleStored = structuredClone(document);
    await storage.put(staleStored);
    const reopened = await repository.get(document.id);
    expect(reopened).toEqual(staleStored);
    expect(await repository.list()).toHaveLength(1);
    await expect(repository.save(document)).rejects.toThrow("stale derived geometry");
    expect(await storage.get(document.id)).toEqual(staleStored);
  });
  it("rejects blank identifiers", async () => {
    const repository = createDrawingDocumentRepository(memoryStorage());
    await expect(repository.get(" ")).rejects.toThrow("ID is required");
    await expect(repository.delete(" ")).rejects.toThrow("ID is required");
  });
});
