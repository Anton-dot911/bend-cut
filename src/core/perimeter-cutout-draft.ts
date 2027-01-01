import { parseDecimal } from "./perimeter-draft";
import type { PerimeterCutout } from "../geometry/perimeter-cutouts";

export type CutoutDraft =
  | { kind: "circle"; x: string; y: string; diameter: string }
  | { kind: "rectangle"; x: string; y: string; width: string; height: string; radius: string };
export function parseCutoutDrafts(drafts: CutoutDraft[]): PerimeterCutout[] {
  return drafts.map((draft, i) => {
    const n = (value: string, label: string) => parseDecimal(value, "Виріз " + (i + 1) + " " + label);
    const x = n(draft.x, "X"), y = n(draft.y, "Y");
    return draft.kind === "circle"
      ? { kind: "circle", x, y, diameter: n(draft.diameter, "Ø") }
      : { kind: "rectangle", x, y, width: n(draft.width, "ширина"), height: n(draft.height, "висота"), radius: n(draft.radius, "R") };
  });
}
