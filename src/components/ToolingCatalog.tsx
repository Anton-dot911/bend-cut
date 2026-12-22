import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import type { ToolingItem, ToolingKind } from "../core/tooling-item";
import { createIndexedDbToolingRepository } from "../storage/tooling-repository";
import { createToolingExport, parseToolingImport } from "../core/tooling-transfer";
import { TOOLING_CATALOG_UPDATED_EVENT } from "../core/tooling-reference";

type Draft = {
  id: string; name: string; kind: ToolingKind; manufacturer: string; model: string;
  noseRadius: string; includedAngleDeg: string; openingWidth: string; shoulderRadius: string; notes: string;
};
const emptyDraft: Draft = {
  id: "", name: "", kind: "punch", manufacturer: "", model: "",
  noseRadius: "", includedAngleDeg: "", openingWidth: "", shoulderRadius: "", notes: ""
};
const optionalNumber = (value: string) => value.trim() === "" ? undefined : Number(value);

export default function ToolingCatalog() {
  const repository = useMemo(() => {
    try { return createIndexedDbToolingRepository(); }
    catch { return null; }
  }, []);
  const [items, setItems] = useState<ToolingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [saving, setSaving] = useState(false);
  const [transferring, setTransferring] = useState(false);

  async function refresh() {
    if (!repository) { setError("IndexedDB недоступна в цьому браузері."); setLoading(false); return; }
    try { setItems(await repository.list()); setError(""); }
    catch (e) { setError(e instanceof Error ? e.message : "Не вдалося завантажити оснастку."); }
    finally { setLoading(false); }
  }
  useEffect(() => { void refresh(); }, [repository]);

  function update<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft(current => ({ ...current, [key]: value }));
  }
  function startCreate() {
    setEditingId(null); setDraft({ ...emptyDraft }); setError(""); setOpen(true);
  }
  function startEdit(item: ToolingItem) {
    setEditingId(item.id);
    setDraft({
      id: item.id, name: item.name, kind: item.kind, manufacturer: item.manufacturer ?? "",
      model: item.model ?? "", noseRadius: item.geometry?.noseRadius?.toString() ?? "",
      includedAngleDeg: item.geometry?.includedAngleDeg?.toString() ?? "",
      openingWidth: item.geometry?.openingWidth?.toString() ?? "",
      shoulderRadius: item.geometry?.shoulderRadius?.toString() ?? "", notes: item.notes ?? ""
    });
    setError(""); setOpen(true);
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!repository) return;
    const item: ToolingItem = {
      id: draft.id.trim(), name: draft.name.trim(), kind: draft.kind,
      ...(draft.manufacturer.trim() ? { manufacturer: draft.manufacturer.trim() } : {}),
      ...(draft.model.trim() ? { model: draft.model.trim() } : {}),
      geometry: {
        ...(optionalNumber(draft.noseRadius) !== undefined ? { noseRadius: optionalNumber(draft.noseRadius) } : {}),
        ...(optionalNumber(draft.includedAngleDeg) !== undefined ? { includedAngleDeg: optionalNumber(draft.includedAngleDeg) } : {}),
        ...(optionalNumber(draft.openingWidth) !== undefined ? { openingWidth: optionalNumber(draft.openingWidth) } : {}),
        ...(optionalNumber(draft.shoulderRadius) !== undefined ? { shoulderRadius: optionalNumber(draft.shoulderRadius) } : {})
      },
      ...(draft.notes.trim() ? { notes: draft.notes.trim() } : {})
    };
    setSaving(true); setError("");
    try {
      if (!editingId && await repository.get(item.id)) throw new Error("Такий ідентифікатор уже існує.");
      await repository.save(item);
      await refresh(); window.dispatchEvent(new Event(TOOLING_CATALOG_UPDATED_EVENT)); setOpen(false); setEditingId(null); setDraft({ ...emptyDraft });
    } catch (e) { setError(e instanceof Error ? e.message : "Не вдалося зберегти оснастку."); }
    finally { setSaving(false); }
  }
  function exportCatalog() {
    try {
      const data = createToolingExport(items);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url; anchor.download = `bend-cut-tooling-${new Date().toISOString().slice(0, 10)}.json`;
      anchor.click(); URL.revokeObjectURL(url); setError("");
    } catch (e) { setError(e instanceof Error ? e.message : "Не вдалося експортувати каталог."); }
  }
  async function importCatalog(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; event.target.value = "";
    if (!file || !repository) return;
    setTransferring(true); setError("");
    try {
      const imported = parseToolingImport(await file.text());
      if (imported.items.length === 0) throw new Error("Файл не містить записів оснастки.");
      const existing = new Set(items.map(item => item.id));
      const duplicates = imported.items.filter(item => existing.has(item.id));
      if (duplicates.length) throw new Error(`Імпорт скасовано: ID вже існують (${duplicates.map(item => item.id).join(", ")}). Наявні записи не перезаписуються.`);
      if (!globalThis.confirm(`Імпортувати ${imported.items.length} записів оснастки? Наявні записи не будуть змінені.`)) return;
      await repository.saveMany(imported.items);
      await refresh();
      window.dispatchEvent(new Event(TOOLING_CATALOG_UPDATED_EVENT));
    } catch (e) { setError(e instanceof Error ? e.message : "Не вдалося імпортувати каталог."); }
    finally { setTransferring(false); }
  }
  async function remove(item: ToolingItem) {
    if (!repository || !globalThis.confirm(`Видалити ${item.kind === "punch" ? "пуансону" : "матрицю"} «${item.id} — ${item.name}»?`)) return;
    try { await repository.delete(item.id); await refresh(); window.dispatchEvent(new Event(TOOLING_CATALOG_UPDATED_EVENT)); }
    catch (e) { setError(e instanceof Error ? e.message : "Не вдалося видалити запис."); }
  }

  return <section className="card tooling-section">
    <div className="section-heading">
      <div><p className="eyebrow">БАЗА ОСНАСТКИ</p><h2>Пуансони та матриці</h2></div>
      <button className="primary-button" onClick={startCreate}>＋ Додати</button>
    </div>
    <p className="section-help">Локальний довідник оснастки. Геометрія зберігається як довідкова інформація та поки не впливає на розрахунок.</p>
    <div className="profile-transfer"><button className="secondary-button" onClick={exportCatalog} disabled={items.length === 0}>Експортувати JSON</button><label className="secondary-button import-button">Імпортувати JSON<input type="file" accept="application/json,.json" onChange={event => void importCatalog(event)} disabled={transferring}/></label><span>{transferring ? "Обробка файлу…" : "Імпорт не перезаписує наявні записи."}</span></div>
    {error && <div className="alert error-box">{error}</div>}
    {loading ? <p className="muted">Завантаження оснастки…</p> : items.length === 0 ?
      <div className="empty-state"><strong>Каталог порожній</strong><span>Додайте пуансон або матрицю з фактичним ідентифікатором виробника чи вашої майстерні.</span></div> :
      <div className="tooling-list">{items.map(item => <article className="tooling-item" key={item.id}>
        <div><strong>{item.id} · {item.name}</strong><span>{item.kind === "punch" ? "Пуансон" : "Матриця"}{item.manufacturer ? ` · ${item.manufacturer}` : ""}{item.model ? ` · ${item.model}` : ""}</span>
        <small>{[
          item.geometry?.noseRadius !== undefined ? `R пуансона ${item.geometry.noseRadius} мм` : "",
          item.geometry?.includedAngleDeg !== undefined ? `Кут ${item.geometry.includedAngleDeg}°` : "",
          item.geometry?.openingWidth !== undefined ? `V ${item.geometry.openingWidth} мм` : "",
          item.geometry?.shoulderRadius !== undefined ? `R плеча ${item.geometry.shoulderRadius} мм` : ""
        ].filter(Boolean).join(" · ") || "Геометрія не задана"}</small></div>
        <div className="tooling-actions"><button className="text-button" onClick={() => startEdit(item)}>Редагувати</button><button className="text-button danger" onClick={() => void remove(item)}>Видалити</button></div>
      </article>)}</div>}
    {open && <form className="profile-form" onSubmit={save}>
      <div className="section-heading"><h3>{editingId ? "Редагувати оснастку" : "Нова оснастка"}</h3><button type="button" className="text-button" onClick={() => setOpen(false)}>Закрити</button></div>
      <div className="form-grid">
        <label className="form-field"><span>Тип</span><select value={draft.kind} onChange={e => update("kind", e.target.value as ToolingKind)}><option value="punch">Пуансон</option><option value="die">Матриця</option></select></label>
        <label className="form-field"><span>Ідентифікатор</span><input value={draft.id} onChange={e => update("id", e.target.value)} required disabled={!!editingId}/></label>
        <label className="form-field"><span>Назва</span><input value={draft.name} onChange={e => update("name", e.target.value)} required/></label>
        <label className="form-field"><span>Виробник</span><input value={draft.manufacturer} onChange={e => update("manufacturer", e.target.value)}/></label>
        <label className="form-field"><span>Модель</span><input value={draft.model} onChange={e => update("model", e.target.value)}/></label>
        <label className="form-field"><span>Радіус носика пуансона, мм</span><input type="number" min="0" step="0.01" value={draft.noseRadius} onChange={e => update("noseRadius", e.target.value)}/></label>
        <label className="form-field"><span>Кут, °</span><input type="number" min="0" max="179.99" step="0.1" value={draft.includedAngleDeg} onChange={e => update("includedAngleDeg", e.target.value)}/></label>
        <label className="form-field"><span>Розкриття матриці V, мм</span><input type="number" min="0" step="0.1" value={draft.openingWidth} onChange={e => update("openingWidth", e.target.value)}/></label>
        <label className="form-field"><span>Радіус плеча матриці, мм</span><input type="number" min="0" step="0.01" value={draft.shoulderRadius} onChange={e => update("shoulderRadius", e.target.value)}/></label>
        <label className="form-field full"><span>Примітки</span><textarea rows={2} value={draft.notes} onChange={e => update("notes", e.target.value)}/></label>
      </div>
      <div className="form-footer"><span>Параметри не підставляються автоматично у формули згинання.</span><button className="primary-button" disabled={saving}>{saving ? "Збереження…" : "Зберегти"}</button></div>
    </form>}
  </section>;
}
