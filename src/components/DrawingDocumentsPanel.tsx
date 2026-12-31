import { useEffect, useMemo, useState } from "react";
import { getDerivedGeometryStatus } from "../geometry/document";
import type { DrawingDocument } from "../geometry/document";
import { sampleArcForPreview } from "../geometry/curves";
import { createIndexedDbDrawingDocumentRepository } from "../storage/drawing-document-repository";
import V3ContourEditor from "./V3ContourEditor";

function circularHoles(document: DrawingDocument) {
  return document.schemaVersion === 1 ? [] : document.circularHoles;
}
function contoursForPreview(document: DrawingDocument) {
  if (document.schemaVersion === 3) {
    return document.analyticContourSet.contours.map(contour => ({
      id: contour.id, role: contour.role,
      points: contour.segments.flatMap(segment => segment.kind === "line"
        ? [segment.start]
        : sampleArcForPreview({
            id: segment.id, kind: "arc", center: segment.center, radius: segment.radius,
            startAngleDeg: segment.startAngleDeg, endAngleDeg: segment.endAngleDeg,
            direction: segment.direction
          }, 5).slice(0, -1))
    }));
  }
  return document.contourSet.contours.map(contour => ({
    id: contour.id, role: contour.role, points: contour.vertices
  }));
}
function bounds(document: DrawingDocument) {
  const points = contoursForPreview(document).flatMap(contour => contour.points);
  const circles = circularHoles(document);
  const xs = [...points.map(point => point.x), ...circles.flatMap(circle => [circle.center.x-circle.radius, circle.center.x+circle.radius])];
  const ys = [...points.map(point => point.y), ...circles.flatMap(circle => [circle.center.y-circle.radius, circle.center.y+circle.radius])];
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}
function DocumentPreview({ document }: { document: DrawingDocument }) {
  const contours = useMemo(() => contoursForPreview(document), [document]);
  const box = useMemo(() => {
    const b = bounds(document);
    const width = Math.max(b.maxX - b.minX, 1), height = Math.max(b.maxY - b.minY, 1);
    const pad = Math.max(width, height) * 0.06;
    return { x: b.minX - pad, y: b.minY - pad, width: width + pad * 2, height: height + pad * 2 };
  }, [document]);
  return <svg className="drawing-document-preview" viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`} role="img" aria-label="Попередній перегляд контурів заготовки">
    {contours.map(contour => <polygon key={contour.id}
      points={contour.points.map(point => `${point.x},${point.y}`).join(" ")}
      className={contour.role === "outer" ? "document-outer-contour" : "document-inner-contour"} />)}
    {circularHoles(document).map(hole => <circle key={hole.id} cx={hole.center.x} cy={hole.center.y} r={hole.radius} className="document-inner-contour"/>)}
  </svg>;
}

export default function DrawingDocumentsPanel() {
  const [documents, setDocuments] = useState<DrawingDocument[]>([]);
  const [selected, setSelected] = useState<DrawingDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [repository] = useState(() => {
    try { return createIndexedDbDrawingDocumentRepository(); }
    catch { return null; }
  });

  async function refresh(preferredId?: string) {
    if (!repository) return;
    try {
      const next = await repository.list();
      setDocuments(next);
      setSelected(current => {
        const id = preferredId ?? current?.id;
        return id ? next.find(document => document.id === id) ?? null : null;
      });
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не вдалося прочитати документи");
    } finally { setLoading(false); }
  }
  useEffect(() => {
    if (!repository) { setError("IndexedDB недоступна в цьому середовищі"); setLoading(false); return; }
    void refresh();
  }, [repository]);

  async function openDocument(id: string) {
    if (!repository) return;
    try {
      const document = await repository.get(id);
      if (!document) throw new Error("Документ не знайдено. Оновіть список.");
      setSelected(document); setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не вдалося відкрити документ");
    }
  }
  async function deleteDocument(document: DrawingDocument) {
    if (!repository || !globalThis.confirm(`Видалити документ «${document.id}»? Цю дію не можна скасувати.`)) return;
    try {
      await repository.delete(document.id);
      if (selected?.id === document.id) setSelected(null);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не вдалося видалити документ");
    }
  }

  return <section className="card drawing-documents-panel">
    <div className="section-heading"><div><p className="eyebrow">ЛОКАЛЬНІ КРЕСЛЕННЯ</p><h2>Документи розгорток</h2></div><button className="secondary-button" type="button" onClick={() => void refresh(selected?.id)} disabled={loading}>Оновити</button></div>
    <p className="section-help">Збережені документи з IndexedDB цього браузера. Вони не синхронізуються між пристроями.</p>
    {error && <div className="alert error-box" role="alert">{error}</div>}
    {loading ? <p className="muted">Завантаження документів…</p> : documents.length === 0 ? <div className="empty-state"><strong>Збережених документів немає</strong><span>Створіть документ у калькуляторі розгортки.</span></div> :
      <div className="drawing-document-list">{documents.map(document => {
        const status = getDerivedGeometryStatus(document);
        const b = bounds(document), width = b.maxX - b.minX, height = b.maxY - b.minY;
        const contourCount = contoursForPreview(document).length;
        const circleCount = circularHoles(document).length;
        return <article className={selected?.id === document.id ? "drawing-document-item selected" : "drawing-document-item"} key={document.id}>
          <div className="drawing-document-meta"><strong>{document.id}</strong><span>{width.toFixed(2)} × {height.toFixed(2)} мм · {contourCount} контур(и){circleCount ? ` · ${circleCount} круг(и)` : ""}</span><span role="status" className={`geometry-status geometry-status-${status.status.toLowerCase()}`}>Геометрія: {status.status === "VALID" ? "актуальна" : status.status === "STALE" ? "застаріла" : "некоректна"}</span></div>
          <div className="drawing-document-actions"><button className="secondary-button" type="button" onClick={() => void openDocument(document.id)}>Відкрити</button><button className="text-button danger" type="button" onClick={() => void deleteDocument(document)}>Видалити</button></div>
        </article>;
      })}</div>}
    {selected && <div className="drawing-document-detail">
      <div className="section-heading"><div><h3>Перегляд документа</h3><small>{selected.id} · schema v{selected.schemaVersion} · мм</small></div><button className="text-button" type="button" onClick={() => setSelected(null)}>Закрити</button></div>
      {getDerivedGeometryStatus(selected).status === "INVALID" ? <div className="alert error-box">Геометрія документа некоректна. Перегляд заблоковано.</div> : <><DocumentPreview document={selected}/>{getDerivedGeometryStatus(selected).status === "STALE" && <div className="alert">Похідна геометрія застаріла. Документ відкрито без автоматичного перерахунку або виправлення.</div>}</>}
      <div className="drawing-document-summary"><span>Зовнішній контур: <strong>{contoursForPreview(selected).filter(contour => contour.role === "outer").length}</strong></span><span>Внутрішні контури: <strong>{contoursForPreview(selected).filter(contour => contour.role === "inner").length}</strong></span><span>Круглі отвори: <strong>{circularHoles(selected).length}</strong></span><span>Елементи креслення: <strong>{selected.drawingEntities.length}</strong></span></div>
      {selected.schemaVersion === 3 && getDerivedGeometryStatus(selected).status !== "INVALID" && <V3ContourEditor document={selected} onDocumentChange={setSelected} onSave={async document => { if (!repository) throw new Error("IndexedDB недоступна"); await repository.save(document); await refresh(document.id); }}/>}\n      <p className="caption">Дуги апроксимуються лише для SVG-перегляду. Виробнича геометрія зберігає точні параметри LINE, ARC і CIRCLE.</p>
    </div>}
  </section>;
}
