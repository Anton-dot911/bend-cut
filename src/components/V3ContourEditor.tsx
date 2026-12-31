import { useState } from "react";
import type { DrawingDocumentV3 } from "../geometry/document";
import type { AnalyticContourSegment } from "../geometry/analytic-contours";
import {
  recomputeDrawingDocumentV3,
  replaceDrawingDocumentV3ContourSegments
} from "../geometry/drawing-document-v3-editing";
import { getDerivedGeometryStatus } from "../geometry/document";

type Draft = {
  x1: string; y1: string; x2: string; y2: string;
  cx: string; cy: string; radius: string; start: string; end: string; direction: "cw" | "ccw";
};
function toDraft(segment: AnalyticContourSegment): Draft {
  return segment.kind === "line"
    ? { x1:String(segment.start.x),y1:String(segment.start.y),x2:String(segment.end.x),y2:String(segment.end.y),cx:"",cy:"",radius:"",start:"",end:"",direction:"ccw" }
    : { x1:"",y1:"",x2:"",y2:"",cx:String(segment.center.x),cy:String(segment.center.y),radius:String(segment.radius),start:String(segment.startAngleDeg),end:String(segment.endAngleDeg),direction:segment.direction };
}
function value(raw: string, name: string) {
  const result = Number(raw);
  if (!raw.trim() || !Number.isFinite(result)) throw new Error(`Поле «${name}» має містити скінченне число.`);
  return result;
}
function NumberInput({ label, value: current, onChange }: { label:string; value:string; onChange:(value:string)=>void }) {
  return <label className="form-field"><span>{label}</span><input type="number" step="any" value={current} onChange={event=>onChange(event.target.value)}/></label>;
}
export default function V3ContourEditor({ document, onDocumentChange, onSave }: {
  document: DrawingDocumentV3;
  onDocumentChange: (document: DrawingDocumentV3) => void;
  onSave: (document: DrawingDocumentV3) => Promise<void>;
}) {
  const [contourId,setContourId]=useState(document.analyticContourSet.contours[0]?.id ?? "");
  const contour=document.analyticContourSet.contours.find(item=>item.id===contourId) ?? document.analyticContourSet.contours[0];
  const [segmentId,setSegmentId]=useState(contour?.segments[0]?.id ?? "");
  const segment=contour?.segments.find(item=>item.id===segmentId) ?? contour?.segments[0];
  const [draft,setDraft]=useState<Draft|null>(segment?toDraft(segment):null);
  const [error,setError]=useState("");
  const [saving,setSaving]=useState(false);
  const status=getDerivedGeometryStatus(document).status;
  function selectContour(id:string) {
    const next=document.analyticContourSet.contours.find(item=>item.id===id);
    setContourId(id);setSegmentId(next?.segments[0]?.id ?? "");
    setDraft(next?.segments[0]?toDraft(next.segments[0]):null);setError("");
  }
  function selectSegment(id:string) {
    const next=contour?.segments.find(item=>item.id===id);
    setSegmentId(id);setDraft(next?toDraft(next):null);setError("");
  }
  function apply() {
    if(!segment||!contour||!draft)return;
    try {
      const replacement:AnalyticContourSegment=segment.kind==="line"
        ? {...segment,start:{x:value(draft.x1,"Початок X"),y:value(draft.y1,"Початок Y")},end:{x:value(draft.x2,"Кінець X"),y:value(draft.y2,"Кінець Y")}}
        : {...segment,center:{x:value(draft.cx,"Центр X"),y:value(draft.cy,"Центр Y")},radius:value(draft.radius,"Радіус"),startAngleDeg:value(draft.start,"Початковий кут"),endAngleDeg:value(draft.end,"Кінцевий кут"),direction:draft.direction};
      const segments=contour.segments.map(item=>item.id===replacement.id?replacement:item);
      const result=replaceDrawingDocumentV3ContourSegments(document,contour.id,segments);
      if(!result.valid||!result.document)throw new Error(result.errors.join("; ")||"Геометрію не прийнято.");
      onDocumentChange(result.document);setError("");
    } catch(cause) { setError(cause instanceof Error?cause.message:"Помилка редагування геометрії"); }
  }
  function recompute() {
    const result=recomputeDrawingDocumentV3(document);
    if(!result.valid||!result.document){setError(result.errors.join("; ")||"Перерахунок не виконано.");return;}
    onDocumentChange(result.document);setError("");
  }
  async function save() {
    setSaving(true);setError("");
    try { await onSave(document); } catch(cause) { setError(cause instanceof Error?cause.message:"Не вдалося зберегти документ"); }
    finally { setSaving(false); }
  }
  return <section className="contour-editor">
    <h4>Редагування аналітичного контуру</h4>
    <p className="caption">Змінюються точні параметри сегментів. Редагування не зберігає документ автоматично.</p>
    <div className="form-grid">
      <label className="form-field"><span>Контур</span><select value={contour?.id??""} onChange={event=>selectContour(event.target.value)}>{document.analyticContourSet.contours.map(item=><option key={item.id} value={item.id}>{item.id} · {item.role==="outer"?"зовнішній":"внутрішній"}</option>)}</select></label>
      <label className="form-field"><span>Сегмент</span><select value={segment?.id??""} onChange={event=>selectSegment(event.target.value)}>{contour?.segments.map(item=><option key={item.id} value={item.id}>{item.id} · {item.kind.toUpperCase()}</option>)}</select></label>
    </div>
    {segment&&draft&&<><p className="editor-kind">Сегмент {segment.id} · <strong>{segment.kind.toUpperCase()}</strong></p><div className="form-grid">
      {segment.kind==="line"?<>
        <NumberInput label="Початок X, мм" value={draft.x1} onChange={v=>setDraft({...draft,x1:v})}/>
        <NumberInput label="Початок Y, мм" value={draft.y1} onChange={v=>setDraft({...draft,y1:v})}/>
        <NumberInput label="Кінець X, мм" value={draft.x2} onChange={v=>setDraft({...draft,x2:v})}/>
        <NumberInput label="Кінець Y, мм" value={draft.y2} onChange={v=>setDraft({...draft,y2:v})}/>
      </>:<>
        <NumberInput label="Центр X, мм" value={draft.cx} onChange={v=>setDraft({...draft,cx:v})}/>
        <NumberInput label="Центр Y, мм" value={draft.cy} onChange={v=>setDraft({...draft,cy:v})}/>
        <NumberInput label="Радіус, мм" value={draft.radius} onChange={v=>setDraft({...draft,radius:v})}/>
        <NumberInput label="Початковий кут, °" value={draft.start} onChange={v=>setDraft({...draft,start:v})}/>
        <NumberInput label="Кінцевий кут, °" value={draft.end} onChange={v=>setDraft({...draft,end:v})}/>
        <label className="form-field"><span>Напрямок дуги</span><select value={draft.direction} onChange={event=>setDraft({...draft,direction:event.target.value as "cw"|"ccw"})}><option value="ccw">CCW</option><option value="cw">CW</option></select></label>
      </>}
    </div><div className="editor-actions"><button className="secondary-button" type="button" onClick={apply}>Перевірити та застосувати</button><button className="text-button" type="button" onClick={()=>setDraft(toDraft(segment))}>Скасувати локальні зміни</button></div></>}
    {error&&<div className="alert error-box" role="alert">{error}</div>}
    <div className="editor-actions editor-workflow"><button className="primary-button" type="button" onClick={recompute} disabled={status!=="STALE"}>Recompute · Перерахувати</button><button className="secondary-button" type="button" onClick={()=>void save()} disabled={status!=="VALID"||saving}>{saving?"Збереження…":"Зберегти VALID документ"}</button><span className={`geometry-status geometry-status-${status.toLowerCase()}`}>Статус: {status}</span></div>
  </section>;
}
