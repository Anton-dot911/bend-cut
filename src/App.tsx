import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { calculateBendAllowance } from "./core/bend";
import type { SheetMetalProcessProfile, FormingMethod, ParameterSource, ProfileStatus } from "./core/process-profile";
import { createIndexedDbProcessProfileRepository } from "./storage/process-profile-repository";
import FlatPatternCalculator from "./components/FlatPatternCalculator";
import PerimeterCalculator from "./components/PerimeterCalculator";
import DrawingDocumentsPanel from "./components/DrawingDocumentsPanel";
import KFactorCalibrationPanel from "./components/KFactorCalibrationPanel";
import { createProcessProfileExport, parseProcessProfileImport } from "./core/process-profile-transfer";
import ToolingCatalog from "./components/ToolingCatalog";
import ToolingIdField from "./components/ToolingIdField";
import { resolveToolingReference, TOOLING_CATALOG_UPDATED_EVENT } from "./core/tooling-reference";
import type { ToolingItem, ToolingKind } from "./core/tooling-item";
import { createIndexedDbToolingRepository } from "./storage/tooling-repository";

type ProfileDraft = {
  name: string; materialName: string; grade: string; thickness: string;
  punchId: string; dieId: string; formingMethod: FormingMethod;
  insideRadius: string; kFactor: string; parameterSource: ParameterSource;
  status: ProfileStatus; notes: string;
};
const emptyDraft: ProfileDraft = {
  name: "", materialName: "", grade: "", thickness: "1.2", punchId: "", dieId: "",
  formingMethod: "air_bending", insideRadius: "1.2", kFactor: "0.35",
  parameterSource: "manual", status: "draft", notes: ""
};
const methodLabels: Record<FormingMethod, string> = {
  air_bending: "Повітряне згинання", bottoming: "Дотискання", coining: "Калібрування", other: "Інше"
};
const sourceLabels: Record<ParameterSource, string> = { manual: "Ручні", reference: "Довідкові", calibrated: "Калібровані" };
const statusLabels: Record<ProfileStatus, string> = { draft: "Чернетка", provisional: "Попередній", validated: "Підтверджений" };

function toDraft(profile: SheetMetalProcessProfile): ProfileDraft {
  return {
    name: profile.name, materialName: profile.material.name, grade: profile.material.grade ?? "",
    thickness: String(profile.thickness), punchId: profile.tooling.punchId, dieId: profile.tooling.dieId,
    formingMethod: profile.formingMethod, insideRadius: String(profile.insideRadius),
    kFactor: String(profile.kFactor), parameterSource: profile.parameterSource,
    status: profile.status, notes: profile.notes ?? ""
  };
}
function makeId() {
  return globalThis.crypto?.randomUUID?.() ?? `profile-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function App() {
  const [thickness, setThickness] = useState(1.2);
  const [radius, setRadius] = useState(1.5);
  const [angle, setAngle] = useState(90);
  const [k, setK] = useState(0.35);
  const [profiles, setProfiles] = useState<SheetMetalProcessProfile[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [storageError, setStorageError] = useState("");
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [draft, setDraft] = useState<ProfileDraft>(emptyDraft);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [transferError, setTransferError] = useState("");
  const [transferring, setTransferring] = useState(false);
  const [toolingItems, setToolingItems] = useState<ToolingItem[]>([]);
  const [toolingCatalogState, setToolingCatalogState] = useState<"loading" | "ready" | "unavailable">("loading");

  const repository = useMemo(() => {
    try { return createIndexedDbProcessProfileRepository(); }
    catch (error) { setStorageError(error instanceof Error ? error.message : "IndexedDB недоступна"); return null; }
  }, []);

  async function refreshProfiles() {
    if (!repository) return;
    try { setProfiles(await repository.list()); setStorageError(""); }
    catch (error) { setStorageError(error instanceof Error ? error.message : "Не вдалося прочитати профілі"); }
    finally { setLoading(false); }
  }
  useEffect(() => { void refreshProfiles(); }, [repository]);

  useEffect(() => {
    let active = true;
    const loadCatalog = async () => {
      try {
        const items = await createIndexedDbToolingRepository().list();
        if (active) { setToolingItems(items); setToolingCatalogState("ready"); }
      } catch {
        if (active) { setToolingItems([]); setToolingCatalogState("unavailable"); }
      }
    };
    const handleCatalogUpdate = () => { void loadCatalog(); };
    void loadCatalog();
    window.addEventListener(TOOLING_CATALOG_UPDATED_EVENT, handleCatalogUpdate);
    return () => { active = false; window.removeEventListener(TOOLING_CATALOG_UPDATED_EVENT, handleCatalogUpdate); };
  }, []);

  const result = useMemo(() => {
    try { return { value: calculateBendAllowance({ thickness, insideRadius: radius, angleDeg: angle, kFactor: k }).bendAllowance, error: "" }; }
    catch (error) { return { value: null, error: error instanceof Error ? error.message : "Некоректні параметри" }; }
  }, [thickness, radius, angle, k]);

  function chooseProfile(id: string) {
    setSelectedId(id);
    if (!id) return;
    const profile = profiles.find(item => item.id === id);
    if (!profile) return;
    setThickness(profile.thickness); setRadius(profile.insideRadius); setK(profile.kFactor);
  }
  function startCreate() { setEditingId(null); setDraft({ ...emptyDraft }); setFormError(""); setFormOpen(true); }
  function startEdit(profile: SheetMetalProcessProfile) {
    setEditingId(profile.id); setDraft(toDraft(profile)); setFormError(""); setFormOpen(true);
  }
  function exportProfiles() {
    try {
      const data = createProcessProfileExport(profiles);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `bend-cut-profiles-${new Date().toISOString().slice(0, 10)}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
      setTransferError("");
    } catch (error) { setTransferError(error instanceof Error ? error.message : "Не вдалося експортувати профілі"); }
  }
  async function importProfiles(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !repository) return;
    setTransferring(true); setTransferError("");
    try {
      const imported = parseProcessProfileImport(await file.text());
      if (imported.profiles.length === 0) throw new Error("Файл не містить профілів для імпорту");
      const existingIds = new Set(profiles.map(profile => profile.id));
      const duplicates = imported.profiles.filter(profile => existingIds.has(profile.id));
      if (duplicates.length) throw new Error(`Імпорт скасовано: ID вже існують (${duplicates.map(profile => profile.id).join(", ")}). Експорт/імпорт не перезаписує наявні профілі.`);
      if (!globalThis.confirm(`Імпортувати ${imported.profiles.length} профілів з файлу «${file.name}»? Наявні профілі не будуть змінені.`)) return;
      await repository.saveMany(imported.profiles);
      await refreshProfiles();
    } catch (error) { setTransferError(error instanceof Error ? error.message : "Не вдалося імпортувати профілі"); }
    finally { setTransferring(false); }
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!repository) return;
    setSaving(true); setFormError("");
    const profile: SheetMetalProcessProfile = {
      id: editingId ?? makeId(), name: draft.name.trim(),
      material: { name: draft.materialName.trim(), ...(draft.grade.trim() ? { grade: draft.grade.trim() } : {}) },
      thickness: Number(draft.thickness), tooling: { punchId: draft.punchId.trim(), dieId: draft.dieId.trim() },
      formingMethod: draft.formingMethod, insideRadius: Number(draft.insideRadius), kFactor: Number(draft.kFactor),
      parameterSource: draft.parameterSource, status: draft.status,
      ...(editingId && profiles.find(item => item.id === editingId)?.calibration ? { calibration: profiles.find(item => item.id === editingId)?.calibration } : {}),
      ...(draft.notes.trim() ? { notes: draft.notes.trim() } : {})
    };
    try {
      await repository.save(profile);
      await refreshProfiles();
      setEditingId(null); setDraft({ ...emptyDraft }); setFormOpen(false);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Не вдалося зберегти профіль");
    } finally { setSaving(false); }
  }
  async function deleteProfile(profile: SheetMetalProcessProfile) {
    if (!repository || !globalThis.confirm(`Видалити профіль «${profile.name}»? Цю дію не можна скасувати.`)) return;
    try {
      await repository.delete(profile.id);
      if (selectedId === profile.id) setSelectedId("");
      await refreshProfiles();
    } catch (error) { setStorageError(error instanceof Error ? error.message : "Не вдалося видалити профіль"); }
  }
  function updateDraft<K extends keyof ProfileDraft>(key: K, value: ProfileDraft[K]) {
    setDraft(current => ({ ...current, [key]: value }));
  }

  return <main className="shell">
    <header className="topbar"><div className="brand-mark">B</div><div><strong>BEND-CUT</strong><small>Sheet metal engineering calculator</small></div><span className="status">V1 · локальний режим</span></header>
    <section className="intro"><p className="eyebrow">РОЗРАХУНОК ЗГИНАННЯ</p><h1>Параметри згину</h1><p>Розрахунок припуску на згин за моделлю нейтрального шару.</p></section>
    <section className="profile-section card">
      <div className="section-heading"><div><p className="eyebrow">БАЗА ТЕХНОЛОГІЧНИХ ДАНИХ</p><h2>Профілі процесу</h2></div><button className="primary-button" onClick={startCreate}>＋ Новий профіль</button></div>
      <p className="section-help">Профіль зберігає параметри конкретного поєднання матеріалу, оснащення та способу згинання.</p>
      <div className="profile-transfer"><button className="secondary-button" onClick={exportProfiles} disabled={profiles.length === 0}>Експортувати JSON</button><label className="secondary-button import-button">Імпортувати JSON<input type="file" accept="application/json,.json" onChange={event => void importProfiles(event)} disabled={transferring}/></label><span>{transferring ? "Обробка файлу…" : "Імпорт не перезаписує наявні профілі."}</span></div>
      {transferError && <div className="alert error-box">{transferError}</div>}
      {storageError && <div className="alert error-box"><strong>Помилка локального сховища</strong><br/>{storageError}. Дані не перемикаються автоматично на тимчасове сховище.</div>}
      {loading ? <p className="muted">Завантаження профілів…</p> : profiles.length === 0 ? <div className="empty-state"><strong>Профілів ще немає</strong><span>Створіть профіль, щоб повторно використовувати перевірені параметри процесу.</span></div> :
        <div className="profile-list">{profiles.map(profile => <article className={selectedId === profile.id ? "profile-item selected" : "profile-item"} key={profile.id}>
          <div className="profile-main"><strong>{profile.name}</strong><span>{profile.material.name}{profile.material.grade ? ` · ${profile.material.grade}` : ""} · ${profile.thickness} мм</span><small>{methodLabels[profile.formingMethod]}</small><ToolingReferenceStatus label="Пуансон" id={profile.tooling.punchId} kind="punch" catalog={toolingItems} catalogState={toolingCatalogState}/><ToolingReferenceStatus label="Матриця" id={profile.tooling.dieId} kind="die" catalog={toolingItems} catalogState={toolingCatalogState}/></div>
          <div className="profile-tags"><span>{sourceLabels[profile.parameterSource]}</span><span className={`tag-${profile.status}`}>{statusLabels[profile.status]}</span></div>
          <div className="profile-actions"><button className="secondary-button" onClick={() => chooseProfile(profile.id)}>{selectedId === profile.id ? "Обрано" : "Застосувати"}</button><button className="text-button" onClick={() => startEdit(profile)}>Редагувати</button><button className="text-button danger" onClick={() => void deleteProfile(profile)}>Видалити</button></div>
        </article>)}</div>}
      {selectedId && <div className="active-profile">Активний профіль: <strong>{profiles.find(p => p.id === selectedId)?.name ?? "не знайдено"}</strong>. Значення товщини, радіуса та K-factor завантажено в калькулятор.</div>}
      {formOpen && <form className="profile-form" onSubmit={saveProfile}>
        <div className="section-heading"><h3>{editingId ? "Редагування профілю" : "Новий профіль"}</h3><button type="button" className="text-button" onClick={() => { setEditingId(null); setDraft({ ...emptyDraft }); setFormError(""); setFormOpen(false); }}>Закрити</button></div>
        <div className="form-grid">
          <TextField label="Назва профілю" value={draft.name} onChange={v => updateDraft("name", v)} required/>
          <TextField label="Матеріал" value={draft.materialName} onChange={v => updateDraft("materialName", v)} required/>
          <TextField label="Марка / grade" value={draft.grade} onChange={v => updateDraft("grade", v)}/>
          <NumberField label="Товщина, мм" value={draft.thickness} onChange={v => updateDraft("thickness", v)} step="0.01"/>
          <ToolingIdField kind="punch" label="Пуансон" value={draft.punchId} onChange={v => updateDraft("punchId", v)} required/>
          <ToolingIdField kind="die" label="Матриця" value={draft.dieId} onChange={v => updateDraft("dieId", v)} required/>
          <SelectField label="Спосіб згинання" value={draft.formingMethod} onChange={v => updateDraft("formingMethod", v as FormingMethod)} options={methodLabels}/>
          <NumberField label="Внутрішній радіус, мм" value={draft.insideRadius} onChange={v => updateDraft("insideRadius", v)} step="0.01"/>
          <NumberField label="K-factor" value={draft.kFactor} onChange={v => updateDraft("kFactor", v)} step="0.01"/>
          <SelectField label="Джерело параметрів" value={draft.parameterSource} onChange={v => updateDraft("parameterSource", v as ParameterSource)} options={sourceLabels}/>
          <SelectField label="Статус профілю" value={draft.status} onChange={v => updateDraft("status", v as ProfileStatus)} options={statusLabels}/>
          <label className="form-field full"><span>Примітки</span><textarea value={draft.notes} onChange={e => updateDraft("notes", e.target.value)} rows={2}/></label>
        </div>
        {formError && <p className="error">{formError}</p>}
        <div className="form-footer"><span>Профіль буде збережено лише в IndexedDB цього браузера.</span><button className="primary-button" disabled={saving}>{saving ? "Збереження…" : "Зберегти профіль"}</button></div>
      </form>}
    </section>
    <ToolingCatalog />
    <section className="workspace">
      <div className="card inputs"><div className="section-heading"><h2>Вхідні параметри</h2><span className={selectedId ? "mode-badge profile-mode" : "mode-badge"}>{selectedId ? "Профіль" : "Ручний режим"}</span></div>
        <Field label="Товщина листа" value={thickness} unit="мм" step="0.1" onChange={setThickness}/>
        <Field label="Внутрішній радіус" value={radius} unit="мм" step="0.1" onChange={setRadius}/>
        <Field label="Кут згину" value={angle} unit="°" step="1" onChange={setAngle}/>
        <Field label="K-factor" value={k} unit="" step="0.01" onChange={setK}/>
        <div className="note"><strong>Важливо для виробництва</strong><br/>Профіль не гарантує точності без перевірки тестовим згином. Ручна зміна параметрів після вибору профілю не змінює збережений профіль.</div>
      </div>
      <div className="card result"><h2>Результат</h2><div className="diagram"><svg viewBox="0 0 340 180" role="img" aria-label="Схема згину"><path d="M38 35 H145 Q165 35 165 55 V125 Q165 145 185 145 H302" fill="none" stroke="#2563eb" strokeWidth="5" strokeLinecap="round"/><path d="M145 18 V35 M165 55 H184" stroke="#94a3b8" strokeDasharray="4 4"/><text x="48" y="22">Сегмент 1</text><text x="190" y="132">Сегмент 2</text><text x="176" y="86" fill="#2563eb">R</text></svg></div>
        <div className="metric"><span>Припуск на згин (BA)</span><strong>{result.value === null ? "—" : result.value.toFixed(3)} <small>мм</small></strong></div>
        {result.error && <p className="error">{result.error}</p>}
        <p className="caption">Результат математичної моделі. Не є підтвердженим виробничим значенням без калібрування.</p>
      </div>
    </section>
    <PerimeterCalculator />
    <DrawingDocumentsPanel />
    <FlatPatternCalculator thickness={thickness} insideRadius={radius} kFactor={k}/>
    <KFactorCalibrationPanel profile={profiles.find(profile => profile.id === selectedId)} repository={repository} onSaved={async () => { await refreshProfiles(); const updated = profiles.find(profile => profile.id === selectedId); if (updated) { const latest = await repository?.get(updated.id); if (latest) { setThickness(latest.thickness); setRadius(latest.insideRadius); setK(latest.kFactor); } } }}/>
    <footer>Дані профілів зберігаються локально на цьому пристрої. Хмарна синхронізація та резервне копіювання не реалізовані.</footer>
  </main>;
}

function ToolingReferenceStatus({ label, id, kind, catalog, catalogState }: {
  label: string; id: string; kind: ToolingKind; catalog: ToolingItem[];
  catalogState: "loading" | "ready" | "unavailable";
}) {
  if (catalogState === "loading") return <small className="muted">{label}: перевірка каталогу…</small>;
  if (catalogState === "unavailable") return <small className="muted">{label}: каталог недоступний; ID «{id || "не задано"}» не перевірено.</small>;
  const resolution = resolveToolingReference(id, kind, catalog);
  if (resolution.status === "empty") return <small className="tooling-reference-warning">{label}: ID не задано.</small>;
  if (resolution.status === "missing") return <small className="tooling-reference-warning">{label}: «{id}» не знайдено в каталозі. Ручне або старе значення збережено.</small>;
  if (resolution.status === "wrong-kind") return <small className="tooling-reference-warning">{label}: «{id}» є в каталозі як {resolution.item.kind === "punch" ? "пуансон" : "матриця"}, але очікується інший тип.</small>;
  const item = resolution.item;
  return <small className="tooling-reference-ok">{label}: {id} — {item.name}{item.manufacturer ? " · " + item.manufacturer : ""}{item.model ? " · " + item.model : ""}</small>;
}

function Field({ label, value, unit, step, onChange }: { label: string; value: number; unit: string; step: string; onChange: (v: number) => void }) {
  return <label className="field"><span>{label}</span><div><input type="number" min="0" step={step} value={value} onChange={e => onChange(Number(e.target.value))}/><em>{unit}</em></div></label>;
}
function TextField({ label, value, onChange, required }: { label: string; value: string; onChange: (v: string) => void; required?: boolean }) {
  return <label className="form-field"><span>{label}</span><input value={value} onChange={e => onChange(e.target.value)} required={required}/></label>;
}
function NumberField({ label, value, onChange, step }: { label: string; value: string; onChange: (v: string) => void; step: string }) {
  return <label className="form-field"><span>{label}</span><input type="number" min="0" step={step} value={value} onChange={e => onChange(e.target.value)} required/></label>;
}
function SelectField<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: string) => void; options: Record<T, string> }) {
  return <label className="form-field"><span>{label}</span><select value={value} onChange={e => onChange(e.target.value)}>{Object.entries(options).map(([key, title]) => <option key={key} value={key}>{title as string}</option>)}</select></label>;
}
