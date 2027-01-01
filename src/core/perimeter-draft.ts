import type { EndpointReference, FormedPerimeterInput, SegmentDimension } from "./perimeter-normalization";
import { perimeterEdges } from "./perimeter-part";
import type { PerimeterEdge } from "./perimeter-part";
import type { PerimeterBandTrims } from "../geometry/perimeter-stepped";

export interface DimensionDraft { length: string; start: EndpointReference; end: EndpointReference }
export interface TrimDraft { startTrim: string; endTrim: string }
export interface BendDraft {
  insideRadius: string; kFactor: string; angleDeg: string; direction: "up" | "down";
  segment: DimensionDraft; bendTrim: TrimDraft; straightTrim: TrimDraft;
}
export interface PerimeterDraft {
  thickness: string; baseWidth: DimensionDraft; baseHeight: DimensionDraft;
  edges: Record<PerimeterEdge, BendDraft[]>;
}
export function createPerimeterDraft(): PerimeterDraft {
  return { thickness: "1.2", baseWidth: { length: "100", start: "tangent", end: "tangent" },
    baseHeight: { length: "60", start: "tangent", end: "tangent" },
    edges: { left: [], right: [], bottom: [], top: [] } };
}
export function createBendDraft(): BendDraft {
  return { insideRadius: "1.2", kFactor: "0.35", angleDeg: "90", direction: "up",
    segment: { length: "20", start: "tangent", end: "tangent" },
    bendTrim: { startTrim: "0", endTrim: "0" }, straightTrim: { startTrim: "0", endTrim: "0" } };
}
export function parseDecimal(value: string, field: string): number {
  const raw = value.trim();
  if (!/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(raw)) throw new Error(field + ": введіть число");
  const number = Number(raw.replace(",", "."));
  if (!Number.isFinite(number)) throw new Error(field + ": некоректне число");
  return number;
}
function dimension(draft: DimensionDraft, field: string): SegmentDimension {
  return { ...draft, length: parseDecimal(draft.length, field) };
}
export function parsePerimeterDraft(draft: PerimeterDraft): { formed: FormedPerimeterInput; trims: PerimeterBandTrims } {
  const formed: FormedPerimeterInput = {
    thickness: parseDecimal(draft.thickness, "Товщина"),
    baseWidth: dimension(draft.baseWidth, "Ширина основи X"),
    baseHeight: dimension(draft.baseHeight, "Висота основи Y"),
    edges: { left: { bends: [] }, right: { bends: [] }, bottom: { bends: [] }, top: { bends: [] } }
  };
  const trims: PerimeterBandTrims = { left: [], right: [], bottom: [], top: [] };
  for (const edge of perimeterEdges) {
    draft.edges[edge].forEach((bend, index) => {
      const label = edge + " / " + (index + 1);
      formed.edges[edge].bends.push({
        insideRadius: parseDecimal(bend.insideRadius, label + " R"),
        kFactor: parseDecimal(bend.kFactor, label + " K"),
        angleDeg: parseDecimal(bend.angleDeg, label + " кут"),
        direction: bend.direction, segment: dimension(bend.segment, label + " довжина")
      });
      for (const trim of [bend.bendTrim, bend.straightTrim]) {
        trims[edge].push({ startTrim: parseDecimal(trim.startTrim, label + " відступ початку"),
          endTrim: parseDecimal(trim.endTrim, label + " відступ кінця") });
      }
    });
  }
  return { formed, trims };
}
