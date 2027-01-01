import { useEffect, useMemo, useState } from "react";
import { createBendDraft, createPerimeterDraft, parsePerimeterDraft } from "../core/perimeter-draft";
import type { BendDraft, DimensionDraft, TrimDraft } from "../core/perimeter-draft";
import type { EndpointReference } from "../core/perimeter-normalization";
import { normalizePerimeter } from "../core/perimeter-normalization";
import type { PerimeterEdge } from "../core/perimeter-part";
import { buildSteppedPerimeter } from "../geometry/perimeter-stepped";
import { buildPerimeterCutoutDocument } from "../geometry/perimeter-cutouts";
import type { PerimeterCutout } from "../geometry/perimeter-cutouts";
import PerimeterCutoutFields, { parseCutoutDrafts } from "./PerimeterCutoutFields";
import type { CutoutDraft } from "./PerimeterCutoutFields";
import { serializeCuttingDxf } from "../geometry/cutting-dxf";
import { serializePerimeterDrawingSvg } from "../geometry/perimeter-drawing-svg";
import { createPerimeterProject } from "../core/perimeter-project";
import type { PerimeterProject } from "../core/perimeter-project";
import { createIndexedDbPerimeterProjectRepository } from "../storage/perimeter-project-repository";
import { buildFormedPerimeterSections } from "../geometry/formed-perimeter";
import { serializeFormedSectionsSvg } from "../geometry/formed-perimeter-svg";
import { buildFormedWireframe } from "../geometry/formed-wireframe";
import { serializeFormedWireframeSvg } from "../geometry/formed-wireframe-svg";
import "./perimeter-calculator.css";

const edges = ["bottom", "right", "top", "left"] as const;
const names: Record<PerimeterEdge, string> = { bottom: "Нижня", right: "Права", top: "Верхня", left: "Ліва" };
const traversal: Record<PerimeterEdge, string> = { bottom: "зліва → направо", right: "знизу → вгору", top: "справа → наліво", left: "зверху → вниз" };
const refs: Record<EndpointReference, string> = { tangent: "Дотична / вільний край", "inside-sharp": "Внутрішній гострий", "outside-sharp": "Зовнішній гострий" };
function Num({ label, value, change }: { label: string; value: string; change: (v: string) => void }) {
  return <label className="form-field"><span>{label}</span><input type="text" inputMode="decimal" value={value} onChange={e => change(e.target.value)}/></label>;
}
function Ref({ label, value, change }: { label: string; value: EndpointReference; change: (v: EndpointReference) => void }) {
  return <label className="form-field"><span>{label}</span><select value={value} onChange={e => change(e.target.value as EndpointReference)}>{Object.entries(refs).map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select></label>;
}
function Dimension({ label, value, change, startLabel, endLabel }: { label: string; value: DimensionDraft; change: (v: DimensionDraft) => void; startLabel: string; endLabel: string }) {
  return <fieldset className="perimeter-fieldset"><legend>{label}</legend><div className="perimeter-fields">
    <Num label="Довжина, мм" value={value.length} change={length => change({ ...value, length })}/>
    <Ref label={startLabel} value={value.start} change={start => change({ ...value, start })}/>
    <Ref label={endLabel} value={value.end} change={end => change({ ...value, end })}/>
  </div></fieldset>;
}
function Trim({ label, value, change }: { label: string; value: TrimDraft; change: (v: TrimDraft) => void }) {
  return <fieldset className="perimeter-fieldset"><legend>{label}</legend><div className="perimeter-fields">
    <Num label="Початок, мм" value={value.startTrim} change={startTrim => change({ ...value, startTrim })}/>
    <Num label="Кінець, мм" value={value.endTrim} change={endTrim => change({ ...value, endTrim })}/>
  </div></fieldset>;
}
export default function PerimeterCalculator() {
  const [draft, setDraft] = useState(createPerimeterDraft);
  const [cutoutDrafts, setCutoutDrafts] = useState<CutoutDraft[]>([]);
  const [exportError, setExportError] = useState("");
  const [projects, setProjects] = useState<PerimeterProject[]>([]);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [projectName, setProjectName] = useState("");
  const [savedSignature, setSavedSignature] = useState(() => JSON.stringify({ name: "", draft: createPerimeterDraft(), cutouts: [] }));
  const [storageMessage, setStorageMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [repository] = useState(() => {
    try { return createIndexedDbPerimeterProjectRepository(); }
    catch { return null; }
  });
  const signature = JSON.stringify({ name: projectName, draft, cutouts: cutoutDrafts });
  const dirty = signature !== savedSignature;
  useEffect(() => {
    let active = true;
    if (!repository) { setStorageMessage("IndexedDB недоступна. Збереження вимкнено."); return; }
    repository.list().then(items => { if (active) setProjects(items); })
      .catch(cause => { if (active) setStorageMessage(String(cause)); });
    return () => { active = false; };
  }, [repository]);
  function openProject(project: PerimeterProject) {
    if (dirty && !window.confirm("Відкрити іншу деталь без збереження поточних змін?")) return;
    setDraft(structuredClone(project.draft));
    setCutoutDrafts(structuredClone(project.cutouts));
    setProjectId(project.id);
    setProjectName(project.name);
    setSavedSignature(JSON.stringify({ name: project.name, draft: project.draft, cutouts: project.cutouts }));
    setStorageMessage("Деталь відкрито. Геометрію перераховано.");
    setExportError("");
  }
  async function saveProject(asNew: boolean) {
    if (!repository || busy) return;
    setBusy(true); setStorageMessage("");
    try {
      const id = !asNew && projectId ? projectId :
        globalThis.crypto?.randomUUID?.() ?? "part-" + Date.now() + "-" + Math.random().toString(36).slice(2);
      const project = createPerimeterProject(id, projectName, draft, cutoutDrafts);
      await repository.save(project);
      setProjectId(id);
      setProjectName(current => current === projectName ? project.name : current);
      setSavedSignature(JSON.stringify({ name: project.name, draft: project.draft, cutouts: project.cutouts }));
      setStorageMessage("Параметри збережено локально.");
      setProjects(await repository.list());
    } catch (cause) { setStorageMessage(cause instanceof Error ? cause.message : String(cause)); }
    finally { setBusy(false); }
  }
  async function deleteProject(project: PerimeterProject) {
    if (!repository || busy || !window.confirm("Видалити збережену деталь «" + project.name + "»?")) return;
    setBusy(true); setStorageMessage("");
    try {
      await repository.delete(project.id);
      if (project.id === projectId) { setProjectId(null); setSavedSignature(""); }
      setProjects(await repository.list());
      setStorageMessage("Запис видалено. Поточні введені параметри не змінено.");
    } catch (cause) { setStorageMessage(cause instanceof Error ? cause.message : String(cause)); }
    finally { setBusy(false); }
  }
  function update(edge: PerimeterEdge, index: number, value: BendDraft) {
    setDraft(current => ({ ...current, edges: { ...current.edges, [edge]: current.edges[edge].map((bend, i) => i === index ? value : bend) } }));
  }
  function add(edge: PerimeterEdge) {
    setDraft(current => ({ ...current, edges: { ...current.edges, [edge]: [...current.edges[edge], createBendDraft()] } }));
  }
  function remove(edge: PerimeterEdge) {
    setDraft(current => ({ ...current, edges: { ...current.edges, [edge]: current.edges[edge].slice(0, -1) } }));
  }
  const result = useMemo(() => {
    try {
      const { formed, trims } = parsePerimeterDraft(draft);
      const normalized = normalizePerimeter(formed);
      const perimeter = buildSteppedPerimeter(normalized, trims);
      const cutouts = parseCutoutDrafts(cutoutDrafts);
      const validated = buildPerimeterCutoutDocument(perimeter, cutouts);
      return { value: { perimeter, cutouts, netArea: validated.netArea, document: validated.document, normalized, trims }, error: "" };
    } catch (cause) {
      return { value: null, error: cause instanceof Error ? cause.message : "Не вдалося побудувати розгортку" };
    }
  }, [draft, cutoutDrafts]);
  const formedDrawing = useMemo(() => {
    if (!result.value) return { svg: "", error: "" };
    try {
      const { normalized, trims } = result.value;
      return { svg: serializeFormedSectionsSvg(buildFormedPerimeterSections(normalized, trims)), error: "" };
    } catch (cause) {
      return { svg: "", error: cause instanceof Error ? cause.message : "Не вдалося побудувати перерізи" };
    }
  }, [result]);
  const viewsDrawing = useMemo(() => {
    if (!result.value) return { svg: "", error: "" };
    try {
      const { normalized, trims, cutouts } = result.value;
      return { svg: serializeFormedWireframeSvg(buildFormedWireframe(normalized, trims, cutouts)), error: "" };
    } catch (cause) {
      return { svg: "", error: cause instanceof Error ? cause.message : "Не вдалося побудувати проєкції" };
    }
  }, [result]);
  function exportFile(format: "dxf" | "svg" | "formed" | "views") {
    setExportError("");
    if (!result.value) return;
    try {
      const { document, perimeter } = result.value;
      const text = format === "dxf" ? serializeCuttingDxf(document) : format === "formed" ? formedDrawing.svg : format === "views" ? viewsDrawing.svg : serializePerimeterDrawingSvg(document, perimeter.bendAxes);
      if (!text) throw new Error("Креслення недоступне");
      const blob = new Blob([text], { type: format === "dxf" ? "application/dxf" : "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const anchor = window.document.createElement("a");
      anchor.href = url;
      anchor.download = format === "dxf" ? "bend-cut-cutting.dxf" : format === "formed" ? "bend-cut-formed-sections.svg" : format === "views" ? "bend-cut-formed-views.svg" : "bend-cut-bending.svg";
      window.document.body.appendChild(anchor);
      try { anchor.click(); } finally {
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 30000);
      }
    } catch (cause) {
      setExportError(cause instanceof Error ? cause.message : "Не вдалося експортувати файл");
    }
  }
  return <section className="card perimeter-calculator">
    <div className="section-heading"><div><p className="eyebrow">ПАРАМЕТРИЧНА ДЕТАЛЬ</p><h2>Згини по периметру</h2></div><span className="mode-badge">Preview</span></div>
    <p className="section-help">Введіть розміри основи та послідовність згинів кожної сторони від основи назовні. Початкові числа — демонстраційні, не розміри деталі «Дно».</p>
    <div className="perimeter-edge">
      <h3>Локальні деталі</h3>
      <label className="form-field"><span>Назва деталі</span><input value={projectName} onChange={e => setProjectName(e.target.value)}/></label>
      <p className="caption">{dirty ? "Є незбережені зміни." : projectId ? "Параметри відповідають збереженій версії." : "Нова деталь."} Зберігається навіть незавершена чернетка; експорт потребує коректної геометрії.</p>
      <div className="perimeter-actions">
        <button type="button" className="primary-button" disabled={!repository || busy || !projectName.trim()} onClick={() => void saveProject(false)}>Зберегти</button>
        <button type="button" className="secondary-button" disabled={!repository || busy || !projectName.trim()} onClick={() => void saveProject(true)}>Зберегти як нову</button>
      </div>
      {projects.map(project => <div key={project.id} className="perimeter-actions">
        <strong>{project.name}{project.id === projectId ? " · відкрита" : ""}</strong>
        <button type="button" className="secondary-button" disabled={busy} onClick={() => openProject(project)}>Відкрити</button>
        <button type="button" className="text-button danger" disabled={busy} onClick={() => void deleteProject(project)}>Видалити</button>
      </div>)}
      {storageMessage && <p role="status">{storageMessage}</p>}
      <p className="caption">Дані зберігаються в IndexedDB цього браузера, без хмарної синхронізації. Очищення даних сайту видалить записи.</p>
    </div>
    <Num label="Товщина листа, мм" value={draft.thickness} change={thickness => setDraft(current => ({ ...current, thickness }))}/>
    <Dimension label="Основа X" value={draft.baseWidth} startLabel="Лівий край" endLabel="Правий край" change={baseWidth => setDraft(current => ({ ...current, baseWidth }))}/>
    <Dimension label="Основа Y" value={draft.baseHeight} startLabel="Нижній край" endLabel="Верхній край" change={baseHeight => setDraft(current => ({ ...current, baseHeight }))}/>
    <p className="caption">Гострий розмір — до теоретичного перетину відповідних граней, не загальний габарит. Для вільного краю обирайте дотичну. Напрям згину локальний від попередньої ділянки. Відступи задаються від кутів дотичної основи; сусідні активні сторони потребують додатних кутових відступів у перших зонах згину.</p>
    {edges.map(edge => <details key={edge} className="perimeter-edge">
      <summary>{names[edge]} сторона · згинів: {draft.edges[edge].length}</summary>
      <p className="caption">Відлік відступів: {traversal[edge]}.</p>
      {draft.edges[edge].map((bend, index) => <div key={index} className="perimeter-bend">
        <h3>Згин {index + 1}</h3>
        <div className="perimeter-fields">
          <Num label="R, мм" value={bend.insideRadius} change={insideRadius => update(edge, index, { ...bend, insideRadius })}/>
          <Num label="K-factor" value={bend.kFactor} change={kFactor => update(edge, index, { ...bend, kFactor })}/>
          <Num label="Кут повороту, ° (до 90)" value={bend.angleDeg} change={angleDeg => update(edge, index, { ...bend, angleDeg })}/>
          <label className="form-field"><span>Напрям</span><select value={bend.direction} onChange={e => update(edge, index, { ...bend, direction: e.target.value as BendDraft["direction"] })}><option value="up">Вгору (+)</option><option value="down">Вниз (−)</option></select></label>
        </div>
        <Dimension label="Ділянка після згину" value={bend.segment} startLabel="Поточний згин" endLabel="Наступний згин / край" change={segment => update(edge, index, { ...bend, segment })}/>
        <Trim label="Відступи зони згину" value={bend.bendTrim} change={bendTrim => update(edge, index, { ...bend, bendTrim })}/>
        <Trim label="Відступи прямої ділянки" value={bend.straightTrim} change={straightTrim => update(edge, index, { ...bend, straightTrim })}/>
      </div>)}
      <div className="perimeter-actions"><button className="secondary-button" type="button" onClick={() => add(edge)} disabled={draft.edges[edge].length >= 12}>＋ Згин</button><button className="text-button" type="button" onClick={() => remove(edge)} disabled={!draft.edges[edge].length}>Видалити останній</button></div>
    </details>)}
    <PerimeterCutoutFields drafts={cutoutDrafts} change={setCutoutDrafts}/>
    {result.value ? <Preview value={result.value.perimeter} cutouts={result.value.cutouts} netArea={result.value.netArea}/> : <div className="alert error-box" role="alert">{result.error}</div>}
    <div className="perimeter-actions">
      <button type="button" className="secondary-button" disabled={!result.value} onClick={() => exportFile("svg")}>Креслення згинання · SVG</button>
      <button type="button" className="primary-button" disabled={!result.value} onClick={() => exportFile("dxf")}>DXF для порізки</button>
    </div>
    <details className="perimeter-edge">
      <summary>Готова деталь · центральні перерізи XZ / YZ</summary>
      <p className="caption">Номінальні перерізи по центру основи з фактичною товщиною листа, внутрішніми та зовнішніми радіусами. Отвори й вирізи тут не відображаються. Це ще не повний комплект видів готової деталі.</p>
      {formedDrawing.svg && <img src={"data:image/svg+xml;charset=utf-8," + encodeURIComponent(formedDrawing.svg)} alt="Центральні перерізи готової деталі XZ і YZ" style={{ width: "100%", height: "auto", display: "block" }}/>}
      {formedDrawing.error && <p role="alert" className="error">{formedDrawing.error}</p>}
      <button type="button" className="secondary-button" disabled={!formedDrawing.svg} onClick={() => exportFile("formed")}>Перерізи готової деталі · SVG</button>
    </details>
    <details className="perimeter-edge">
      <summary>Готова деталь · проєкції XY / XZ / YZ</summary>
      <p className="caption">Каркасні види згори, спереду та збоку в єдиному масштабі. Показано всі ребра, включно з прихованими, та дотичні шви. Отвори й вирізи мають лежати повністю в межах однієї прямої ділянки. Це не повне виробниче креслення.</p>
      {viewsDrawing.svg && <img src={"data:image/svg+xml;charset=utf-8," + encodeURIComponent(viewsDrawing.svg)} alt="Каркасні ортогональні проєкції готової деталі" style={{ width: "100%", height: "auto", display: "block" }}/>}
      {viewsDrawing.error && <p role="alert" className="error">{viewsDrawing.error}</p>}
      <button type="button" className="secondary-button" disabled={!viewsDrawing.svg} onClick={() => exportFile("views")}>Три проєкції · SVG</button>
    </details>
    {exportError && <div className="alert error-box" role="alert">{exportError}</div>}
    <p className="caption">DXF: тільки номінальні контури різу та отвори, мм, 1:1, без компенсації. SVG: контури, осі BA, кути та напрями згинів. Перед виробництвом перевірте DXF у CAD/CAM. Перевірка зіткнень під час згинання ще не реалізована.</p>
  </section>;
}

function Preview({ value, cutouts, netArea }: { value: ReturnType<typeof buildSteppedPerimeter>; cutouts: PerimeterCutout[]; netArea: number }) {
  const points = value.contourSet.contours[0].segments.map(segment => {
    if (segment.kind !== "line") throw new Error("Очікується прямолінійний контур");
    return segment.start;
  });
  const minX = Math.min(...points.map(p => p.x)), maxX = Math.max(...points.map(p => p.x));
  const minY = Math.min(...points.map(p => p.y)), maxY = Math.max(...points.map(p => p.y));
  const pad = Math.max(value.width, value.height) * 0.06;
  return <div className="perimeter-preview">
    <div className="metric"><span>Габарит розгортки X × Y</span><strong>{value.width.toFixed(3)} × {value.height.toFixed(3)} <small>мм</small></strong></div>
    <p>Чиста площа: {netArea.toFixed(2)} мм² · Згинів: {value.bendAxes.length} · Вирізів: {cutouts.length}</p>
    <svg className="perimeter-svg" viewBox={`${minX-pad} ${-maxY-pad} ${maxX-minX+2*pad} ${maxY-minY+2*pad}`} role="img" aria-label="Номінальна розгортка, вид згори">
      <g transform="scale(1 -1)">
        <polygon points={points.map(p => `${p.x},${p.y}`).join(" ")} fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke"/>
        {cutouts.map((cutout, i) => cutout.kind === "circle"
          ? <circle key={i} cx={cutout.x} cy={cutout.y} r={cutout.diameter / 2} fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke"/>
          : <rect key={i} x={cutout.x} y={cutout.y} width={cutout.width} height={cutout.height} rx={cutout.radius} ry={cutout.radius} fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke"/>)}
        {value.bendAxes.map(axis => <line key={axis.edge + axis.bendIndex} x1={axis.start.x} y1={axis.start.y} x2={axis.end.x} y2={axis.end.y} stroke={axis.direction === "up" ? "#2563eb" : "#ea580c"} strokeDasharray="4 3" strokeWidth="1.5" vectorEffect="non-scaling-stroke"/>)}
      </g>
    </svg>
    <p className="caption">Синій — вгору; помаранчевий — вниз. Габарити не округлюються в геометричному ядрі.</p>
  </div>;
}
