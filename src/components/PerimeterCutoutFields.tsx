import { parseDecimal } from "../core/perimeter-draft";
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
function Field({ label, value, change }: { label: string; value: string; change: (value: string) => void }) {
  return <label className="form-field"><span>{label}</span><input type="text" inputMode="decimal" value={value} onChange={e => change(e.target.value)}/></label>;
}
export default function PerimeterCutoutFields({ drafts, change }: { drafts: CutoutDraft[]; change: (drafts: CutoutDraft[]) => void }) {
  return <details className="perimeter-edge">
    <summary>Отвори та внутрішні вирізи · {drafts.length}</summary>
    <p className="caption">Координати X/Y у площині розгортки, від нижнього лівого кута дотичної основи. X праворуч, Y вгору; на полицях можливі від’ємні координати. Для кола задайте центр, для прямокутника — нижній лівий кут його габариту.</p>
    {drafts.map((draft, i) => {
      const update = (value: CutoutDraft) => change(drafts.map((item, index) => index === i ? value : item));
      return <div className="perimeter-bend" key={i}>
        <h3>{draft.kind === "circle" ? "Круглий отвір" : "Прямокутний виріз"} {i + 1}</h3>
        <div className="perimeter-fields">
          <Field label="X, мм" value={draft.x} change={x => update({ ...draft, x })}/>
          <Field label="Y, мм" value={draft.y} change={y => update({ ...draft, y })}/>
          {draft.kind === "circle" ? <Field label="Діаметр, мм" value={draft.diameter} change={diameter => update({ ...draft, diameter })}/> : <>
            <Field label="Ширина X, мм" value={draft.width} change={width => update({ ...draft, width })}/>
            <Field label="Висота Y, мм" value={draft.height} change={height => update({ ...draft, height })}/>
            <Field label="Радіус кутів, мм" value={draft.radius} change={radius => update({ ...draft, radius })}/>
          </>}
        </div>
        <button type="button" className="text-button danger" onClick={() => change(drafts.filter((_, index) => i !== index))}>Видалити виріз</button>
      </div>;
    })}
    <div className="perimeter-actions">
      <button type="button" className="secondary-button" onClick={() => change([...drafts, { kind: "circle", x: "", y: "", diameter: "" }])}>＋ Круглий отвір</button>
      <button type="button" className="secondary-button" onClick={() => change([...drafts, { kind: "rectangle", x: "", y: "", width: "", height: "", radius: "" }])}>＋ Прямокутний виріз</button>
    </div>
    <p className="caption">Координати задано саме на розгортці. При зміні товщини, радіуса або K перевірте їх повторно. Автоматичне перенесення отворів з готової деталі та контроль їх положення відносно зон згину ще не реалізовані.</p>
  </details>;
}
