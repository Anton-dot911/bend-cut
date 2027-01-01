import type { PerimeterDraft, DimensionDraft, TrimDraft, BendDraft } from "./perimeter-draft";
import type { CutoutDraft } from "./perimeter-cutout-draft";
import { perimeterEdges } from "./perimeter-part";

export interface PerimeterProject {
  schemaVersion: 1;
  id: string;
  name: string;
  updatedAt: string;
  draft: PerimeterDraft;
  cutouts: CutoutDraft[];
}
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const string = (v: unknown): v is string => typeof v === "string";
const nonempty = (v: unknown): v is string => string(v) && !!v.trim();
const reference = (v: unknown) => v === "tangent" || v === "inside-sharp" || v === "outside-sharp";
const dimension = (v: unknown): v is DimensionDraft => object(v) && string(v.length) && reference(v.start) && reference(v.end);
const trim = (v: unknown): v is TrimDraft => object(v) && string(v.startTrim) && string(v.endTrim);
const bend = (v: unknown): v is BendDraft => object(v) && string(v.insideRadius) && string(v.kFactor) &&
  string(v.angleDeg) && (v.direction === "up" || v.direction === "down") && dimension(v.segment) && trim(v.bendTrim) && trim(v.straightTrim);
const cutout = (v: unknown): v is CutoutDraft => object(v) && string(v.x) && string(v.y) &&
  (v.kind === "circle" ? string(v.diameter) : v.kind === "rectangle" && string(v.width) && string(v.height) && string(v.radius));

/** Structural validation only: incomplete numeric drafts must be recoverable. */
export function validatePerimeterProject(value: unknown): PerimeterProject {
  if (!object(value) || value.schemaVersion !== 1 || !nonempty(value.id) || !nonempty(value.name) ||
    !nonempty(value.updatedAt) || !Number.isFinite(Date.parse(value.updatedAt)) ||
    !object(value.draft) || !string(value.draft.thickness) || !dimension(value.draft.baseWidth) ||
    !dimension(value.draft.baseHeight) || !object(value.draft.edges) ||
    !Array.isArray(value.cutouts) || !value.cutouts.every(cutout)) throw new Error("Некоректний формат параметричної деталі");
  const edges = value.draft.edges;
  for (const edge of perimeterEdges) {
    const chain = edges[edge];
    if (!Array.isArray(chain) || chain.length > 12 || !chain.every(bend)) throw new Error("Некоректні згини: " + edge);
  }
  return structuredClone(value) as unknown as PerimeterProject;
}
export function createPerimeterProject(id: string, name: string, draft: PerimeterDraft, cutouts: CutoutDraft[], updatedAt = new Date().toISOString()) {
  return validatePerimeterProject({ schemaVersion: 1, id, name: name.trim(), updatedAt, draft, cutouts });
}
