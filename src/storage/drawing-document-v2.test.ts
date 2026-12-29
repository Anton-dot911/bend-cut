import { describe, expect, it } from "vitest";
import { buildDrawingDocument, buildDrawingDocumentV2 } from "../geometry/document";
import type { DrawingDocument } from "../geometry/document";
import type { PartContourSet } from "../geometry/contours";
import { createDrawingDocumentRepository, type DrawingDocumentStorage } from "./drawing-document-repository";

const part: PartContourSet = {
  schemaVersion: 1, id: "part-repo", unit: "mm",
  contours: [{id:"outer-repo",role:"outer",vertices:[{x:0,y:0},{x:80,y:0},{x:80,y:40},{x:0,y:40}]}]
};
function storage(): DrawingDocumentStorage {
  const records = new Map<string, unknown>();
  return {
    async list() { return [...records.values()].map(value => structuredClone(value)); },
    async get(id) { const value = records.get(id); return value === undefined ? undefined : structuredClone(value); },
    async put(document) { records.set(document.id, structuredClone(document)); },
    async delete(id) { records.delete(id); }
  };
}
describe("drawing document repository V1/V2 compatibility", () => {
  it("stores and reopens exact V2 circles while retaining V1 records", async () => {
    const adapter = storage(), repository = createDrawingDocumentRepository(adapter);
    const v1 = buildDrawingDocument(part, [], "legacy-v1");
    const v2 = buildDrawingDocumentV2(part, [
      {id:"hole-v2",kind:"circle-hole",center:{x:30,y:20},radius:4}
    ], [], "new-v2");
    await repository.save(v1);
    await repository.save(v2);
    const reopenedV1 = await repository.get(v1.id), reopenedV2 = await repository.get(v2.id);
    expect(reopenedV1).toEqual(v1);
    expect(reopenedV2).toEqual(v2);
    expect(reopenedV2?.schemaVersion).toBe(2);
    if (reopenedV2?.schemaVersion !== 2) throw new Error("Expected V2 document");
    expect(reopenedV2.cuttingGeometry.layers.CUT_CIRCLES[0]).toEqual({
      id:"hole-v2",kind:"circle",center:{x:30,y:20},radius:4
    });
    expect((await repository.list()).map(document => document.id)).toEqual(["legacy-v1","new-v2"]);
  });
  it("retains clone isolation for V2 circles", async () => {
    const repository = createDrawingDocumentRepository(storage());
    const document = buildDrawingDocumentV2(part, [
      {id:"hole-copy",kind:"circle-hole",center:{x:30,y:20},radius:4}
    ], [], "copy-v2");
    await repository.save(document);
    document.circularHoles[0].center.x = 999;
    expect((await repository.get("copy-v2"))?.schemaVersion).toBe(2);
    const reopened = await repository.get("copy-v2");
    if (reopened?.schemaVersion !== 2) throw new Error("Expected V2 document");
    reopened.circularHoles[0].center.x = 888;
    const fresh = await repository.get("copy-v2");
    if (fresh?.schemaVersion !== 2) throw new Error("Expected V2 document");
    expect(fresh.circularHoles[0].center.x).toBe(30);
  });
  it("rejects invalid V2 documents before writing", async () => {
    const repository = createDrawingDocumentRepository(storage());
    const document = buildDrawingDocumentV2(part, [
      {id:"hole-invalid",kind:"circle-hole",center:{x:30,y:20},radius:4}
    ], [], "invalid-v2");
    document.circularHoles[0].radius = -1;
    await expect(repository.save(document as DrawingDocument)).rejects.toThrow("Cannot save invalid drawing document");
  });
});
