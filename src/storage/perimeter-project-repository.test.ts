import { describe, expect, it } from "vitest";
import { createPerimeterProjectRepository } from "./perimeter-project-repository";
import { createPerimeterProject, validatePerimeterProject } from "../core/perimeter-project";
import { createBendDraft, createPerimeterDraft, parsePerimeterDraft } from "../core/perimeter-draft";
import { parseCutoutDrafts } from "../core/perimeter-cutout-draft";
import { normalizePerimeter } from "../core/perimeter-normalization";
import { buildSteppedPerimeter } from "../geometry/perimeter-stepped";
import { buildPerimeterCutoutDocument } from "../geometry/perimeter-cutouts";
import { serializeCuttingDxf } from "../geometry/cutting-dxf";
import type { PerimeterProject } from "../core/perimeter-project";

function memory() {
  const data = new Map<string, PerimeterProject>();
  return createPerimeterProjectRepository({
    async list() { return [...data.values()]; },
    async put(project) { data.set(project.id, project); },
    async delete(id) { data.delete(id); }
  });
}
function dxf(project: PerimeterProject) {
  const { formed, trims } = parsePerimeterDraft(project.draft);
  const perimeter = buildSteppedPerimeter(normalizePerimeter(formed), trims);
  return serializeCuttingDxf(buildPerimeterCutoutDocument(perimeter, parseCutoutDrafts(project.cutouts)).document);
}
describe("perimeter project storage", () => {
  it("restores identical export and makes independent modified copies", async () => {
    const repo = memory(), draft = createPerimeterDraft();
    draft.thickness = "1,5";
    draft.edges.left.push({ ...createBendDraft(), insideRadius: "1,5", kFactor: "0,22" });
    const original = createPerimeterProject("original", "Original", draft, [{ kind: "circle", x: "10", y: "10", diameter: "7,5" }]);
    await repo.save(original);
    const before = dxf(original);
    const [loaded] = await repo.list();
    expect(dxf(loaded)).toBe(before);
    loaded.draft.thickness = "1,2";
    loaded.draft.edges.left[0].insideRadius = "1,2";
    loaded.draft.edges.left[0].kFactor = "0,35";
    await repo.save(createPerimeterProject("modified", "Modified", loaded.draft, loaded.cutouts));
    const records = await repo.list();
    expect(records).toHaveLength(2);
    expect(dxf(records.find(p => p.id === "original")!)).toBe(before);
    expect(dxf(records.find(p => p.id === "modified")!)).not.toBe(before);
    await repo.delete("modified");
    expect(await repo.list()).toHaveLength(1);
  });
  it("preserves incomplete drafts and rejects unsupported schema", async () => {
    const repo = memory(), draft = createPerimeterDraft();
    draft.thickness = "";
    const p = createPerimeterProject("a", "Draft", draft, []);
    await repo.save(p);
    expect((await repo.list())[0].draft.thickness).toBe("");
    expect(() => validatePerimeterProject({ ...p, schemaVersion: 2 })).toThrow();
    expect(() => validatePerimeterProject({ ...p, cutouts: [{ kind: "unknown" }] })).toThrow();
  });
  it("updates only the selected record", async () => {
    const repo = memory(), draft = createPerimeterDraft();
    await repo.save(createPerimeterProject("a", "A", draft, []));
    await repo.save(createPerimeterProject("b", "B", draft, []));
    await repo.save(createPerimeterProject("a", "Renamed", draft, []));
    expect((await repo.list()).map(p => p.name).sort()).toEqual(["B", "Renamed"]);
  });
});
