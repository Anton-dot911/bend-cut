import { useMemo, useState } from "react";
import type { BendInput } from "../core/bend";
import { calculateFlatPattern } from "../core/flat-pattern";
import { calculateFlatPatternFromOutsideDimensions } from "../core/outside-dimensions";
import { buildDevelopedGeometry, buildCalculatorDrawingDocument } from "../geometry";
import { createIndexedDbDrawingDocumentRepository } from "../storage/drawing-document-repository";
import type { GeometryDocument } from "../geometry/types";
import DevelopedGeometryPreview from "./DevelopedGeometryPreview";

type DimensionMode = "tangent" | "outside";
type Props = { thickness: number; insideRadius: number; kFactor: number };

export default function FlatPatternCalculator({ thickness, insideRadius, kFactor }: Props) {
  const [mode, setMode] = useState<DimensionMode>("tangent");
  const [dimensions, setDimensions] = useState<string[]>(["40", "60"]);
  const [angles, setAngles] = useState<string[]>(["90"]);
  const [blankWidth, setBlankWidth] = useState("40");
  const [documentSaveState, setDocumentSaveState] = useState<{ status: "idle" | "saving" | "saved" | "error"; message: string }>({ status: "idle", message: "" });

  function setBendCount(value: number) {
    const count = Math.max(0, Math.min(12, Math.floor(value)));
    setAngles(current => Array.from({ length: count }, (_, i) => current[i] ?? "90"));
    setDimensions(current => Array.from({ length: count + 1 }, (_, i) => current[i] ?? "40"));
    setDocumentSaveState({ status: "idle", message: "" });
  }
  function updateDimension(index: number, value: string) {
    setDimensions(current => current.map((item, i) => i === index ? value : item));
    setDocumentSaveState({ status: "idle", message: "" });
  }
  function updateAngle(index: number, value: string) {
    setAngles(current => current.map((item, i) => i === index ? value : item));
    setDocumentSaveState({ status: "idle", message: "" });
  }

  const calculation = useMemo(() => {
    try {
      const lengths = dimensions.map(Number);
      const bends: BendInput[] = angles.map(angle => ({
        thickness, insideRadius, kFactor, angleDeg: Number(angle)
      }));
      if (dimensions.some(value => value.trim() === "") || angles.some(value => value.trim() === "")) {
        throw new Error("Заповніть усі розміри та кути згину.");
      }
      if (mode === "tangent") {
        const result = calculateFlatPattern({ straightSegments: lengths, bends });
        let geometry: GeometryDocument | null = null;
        let geometryError = "";
        try {
          geometry = buildDevelopedGeometry({
            straightSegments: lengths,
            bendAllowances: result.bendAllowances,
            bendAnglesDeg: bends.map(bend => bend.angleDeg),
            bendDirections: bends.map(() => "unspecified" as const)
          });
        } catch (error) {
          geometryError = error instanceof Error ? error.message : "Не вдалося побудувати геометрію.";
        }
        return { result: { flatLength: result.flatLength, straightLengthTotal: result.straightLengthTotal, bendAllowanceTotal: result.bendAllowanceTotal, outsideDimensionTotal: 0, bendDeductionTotal: 0 }, error: "", allowances: result.bendAllowances, deductions: [] as number[], geometry, geometryError };
      }
      const result = calculateFlatPatternFromOutsideDimensions({ outsideLegDimensions: lengths, bends });
      return { result: { flatLength: result.flatLength, straightLengthTotal: 0, bendAllowanceTotal: 0, outsideDimensionTotal: result.outsideDimensionTotal, bendDeductionTotal: result.bendDeductionTotal }, error: "", allowances: [] as number[], deductions: result.bendDeductions, geometry: null as GeometryDocument | null, geometryError: "Геометрична побудова для режиму зовнішніх розмірів ще не реалізована." };
    } catch (error) {
      return { result: null, error: error instanceof Error ? error.message : "Не вдалося виконати розрахунок.", allowances: [] as number[], deductions: [] as number[], geometry: null as GeometryDocument | null, geometryError: "" };
    }
  }, [dimensions, angles, mode, thickness, insideRadius, kFactor]);

  async function saveDrawingDocument() {
    if (!calculation.geometry || calculation.error) return;
    setDocumentSaveState({ status: "saving", message: "Збереження документа…" });
    try {
      const makeId = () => globalThis.crypto?.randomUUID?.() ??
        `drawing-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const documentId = makeId();
      const document = buildCalculatorDrawingDocument({
        developedGeometry: calculation.geometry,
        width: Number(blankWidth),
        blankId: `${documentId}:blank`,
        documentId
      });
      await createIndexedDbDrawingDocumentRepository().save(document);
      setDocumentSaveState({
        status: "saved",
        message: `Документ ${document.id} збережено локально. Контур різання: 1 зовнішній, 0 внутрішніх.`
      });
    } catch (error) {
      setDocumentSaveState({
        status: "error",
        message: error instanceof Error ? error.message : "Не вдалося зберегти документ."
      });
    }
  }

  const diagramPoints = useMemo(() => {
    const lengths = dimensions.map(value => Math.max(12, Number(value) || 12));
    let x = 0, y = 0, direction = 0;
    const points: Array<[number, number]> = [[x, y]];
    lengths.forEach((length, index) => {
      x += Math.cos(direction * Math.PI / 180) * length;
      y += Math.sin(direction * Math.PI / 180) * length;
      points.push([x, y]);
      if (index < angles.length) direction += Number(angles[index]) || 0;
    });
    const xs = points.map(point => point[0]), ys = points.map(point => point[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const width = Math.max(1, maxX - minX), height = Math.max(1, maxY - minY);
    const scale = Math.min(300 / width, 115 / height);
    return points.map(([px, py]) => [20 + (px - minX) * scale, 15 + (py - minY) * scale] as [number, number]);
  }, [dimensions, angles]);
  const polyline = diagramPoints.map(point => point.join(",")).join(" ");

  return <section className="card flat-pattern">
    <div className="section-heading"><div><p className="eyebrow">РОЗГОРТКА ДЕТАЛІ</p><h2>Багатозгинний розрахунок</h2></div><span className="mode-badge">V1</span></div>
    <p className="section-help">Оберіть тип розмірів. Два режими використовують різні геометричні конвенції — змішувати їх не можна.</p>
    <div className="dimension-mode" role="group" aria-label="Конвенція розмірів">
      <label><input type="radio" name="dimension-mode" checked={mode === "tangent"} onChange={() => { setMode("tangent"); setDocumentSaveState({ status: "idle", message: "" }); }}/><span><strong>Між точками дотику</strong><small>Довжини прямих ділянок між дотичними</small></span></label>
      <label><input type="radio" name="dimension-mode" checked={mode === "outside"} onChange={() => { setMode("outside"); setDocumentSaveState({ status: "idle", message: "" }); }}/><span><strong>Зовнішні розміри полиць</strong><small>До теоретичних гострих перетинів</small></span></label>
    </div>
    <div className="pattern-controls">
      <label className="form-field bend-count"><span>Кількість згинів</span><input type="number" min="0" max="12" step="1" value={angles.length} onChange={event => setBendCount(Number(event.target.value))}/></label>
      <div className="process-summary"><span>Параметри згину</span><strong>t = {thickness} мм · R = {insideRadius} мм · K = {kFactor}</strong><small>Використовуються поточні параметри калькулятора.</small></div>
      <label className="form-field bend-count"><span>Ширина заготовки</span><input type="number" min="0.01" step="0.1" value={blankWidth} onChange={event => { setBlankWidth(event.target.value); setDocumentSaveState({ status: "idle", message: "" }); }}/></label>
    </div>
    <div className="pattern-grid">
      <div className="pattern-inputs">
        <h3>{mode === "tangent" ? "Прямі ділянки" : "Зовнішні полиці"}</h3>
        {dimensions.map((value, index) => <label className="pattern-row" key={index}><span>{mode === "tangent" ? "Ділянка" : "Полиця"} {index + 1}</span><div><input type="number" min="0" step="0.1" value={value} onChange={event => updateDimension(index, event.target.value)}/><em>мм</em></div></label>)}
        {angles.length > 0 && <h3 className="bend-list-title">Кути згинів</h3>}
        {angles.map((value, index) => <label className="pattern-row" key={index}><span>Згин {index + 1}</span><div><input type="number" min="0.1" max="180" step="1" value={value} onChange={event => updateAngle(index, event.target.value)}/><em>°</em></div></label>)}
      </div>
      <div className="pattern-visual">
        <h3>Схема послідовності</h3>
        <svg viewBox="0 0 340 150" role="img" aria-label="Схематичне зображення послідовності прямих ділянок та згинів">
          <polyline points={polyline} transform="translate(0 8)" fill="none" stroke="#2563eb" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
          {diagramPoints.map(([x,y], index) => <circle key={index} cx={x} cy={y + 8} r="3.5" fill="#1d4ed8"/>)}
        </svg>
        <p>Схема умовна: показує порядок ділянок і напрямок згинів, але не є кресленням масштабу або контролем зіткнень.</p>
      </div>
    </div>
    {mode === "tangent" && calculation.geometry && <DevelopedGeometryPreview geometry={calculation.geometry}/>}
    {mode === "tangent" && !calculation.error && !calculation.geometry && calculation.geometryError && <p className="caption">Геометричну модель не побудовано: {calculation.geometryError}</p>}
    {mode === "outside" && <p className="caption">Координатна побудова для зовнішньої конвенції буде додана окремо після формалізації її геометричного відображення.</p>}
    {calculation.error ? <div className="alert error-box">{calculation.error}</div> : calculation.result && <div className="pattern-result">
      <div className="metric"><span>Загальна довжина заготовки</span><strong>{calculation.result.flatLength.toFixed(3)} <small>мм</small></strong></div>
      <div className="breakdown">
        {mode === "tangent" ? <>
          <span>Сума прямих ділянок: <strong>{calculation.result.straightLengthTotal.toFixed(3)} мм</strong></span>
          <span>Сума припусків BA: <strong>{calculation.result.bendAllowanceTotal.toFixed(3)} мм</strong></span>
          {calculation.allowances.map((value, index) => <small key={index}>BA згину {index + 1}: {value.toFixed(3)} мм</small>)}
        </> : <>
          <span>Сума зовнішніх розмірів: <strong>{calculation.result.outsideDimensionTotal.toFixed(3)} мм</strong></span>
          <span>Сума відрахувань BD: <strong>{calculation.result.bendDeductionTotal.toFixed(3)} мм</strong></span>
          {calculation.deductions.map((value, index) => <small key={index}>BD згину {index + 1}: {value.toFixed(3)} мм</small>)}
        </>}
      </div>
    </div>}
    {mode === "tangent" && <div className="document-save-panel">
      <button className="primary-button" type="button" onClick={() => void saveDrawingDocument()}
        disabled={!calculation.geometry || !!calculation.error || !Number.isFinite(Number(blankWidth)) || Number(blankWidth) <= 0 || documentSaveState.status === "saving"}>
        {documentSaveState.status === "saving" ? "Збереження…" : "Створити та зберегти документ розгортки"}
      </button>
      <p className="caption">Буде створено прямокутну заготовку з квадратними торцями на основі довжини розгортки та заданої ширини. Отвори, вирізи й розвантаження згинів не додаються автоматично.</p>
      {documentSaveState.message && <div className={documentSaveState.status === "error" ? "alert error-box" : "active-profile"} role="status">{documentSaveState.message}</div>}
    </div>}
    <p className="caption">Результат для лінійного ланцюга. Не враховує припуски на обрізання, розвантажувальні вирізи, пружинення, зіткнення інструмента та виробничі допуски. Перевірте параметри тестовим згином.</p>
  </section>;
}
