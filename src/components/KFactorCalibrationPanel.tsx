import { useMemo, useState } from "react";
import { calibrateKFactorFromFlatLength } from "../core/k-factor-calibration";
import type { SheetMetalProcessProfile } from "../core/process-profile";
import type { ProcessProfileRepository } from "../storage/process-profile-repository";

type Props = {
  profile: SheetMetalProcessProfile | undefined;
  repository: ProcessProfileRepository | null;
  onSaved: () => Promise<void>;
};

export default function KFactorCalibrationPanel({ profile, repository, onSaved }: Props) {
  const [legs, setLegs] = useState<string[]>(["40", "60"]);
  const [angles, setAngles] = useState<string[]>(["90"]);
  const [measured, setMeasured] = useState("97.616");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function setBendCount(count: number) {
    const safe = Math.max(1, Math.min(12, Math.floor(count) || 1));
    setAngles(current => Array.from({ length: safe }, (_, i) => current[i] ?? "90"));
    setLegs(current => Array.from({ length: safe + 1 }, (_, i) => current[i] ?? "40"));
  }

  const calculation = useMemo(() => {
    if (!profile || legs.some(v => !v.trim()) || angles.some(v => !v.trim()) || !measured.trim()) return null;
    try {
      return { result: calibrateKFactorFromFlatLength({
        outsideLegDimensions: legs.map(Number),
        bends: angles.map(angleDeg => ({
          thickness: profile.thickness,
          insideRadius: profile.insideRadius,
          angleDeg: Number(angleDeg)
        })),
        measuredFlatLength: Number(measured)
      }), error: "" };
    } catch (e) {
      return { result: null, error: e instanceof Error ? e.message : "Помилка калібрування" };
    }
  }, [profile, legs, angles, measured]);

  async function applyCalibration() {
    if (!profile || !repository || !calculation?.result) return;
    if (profile.status === "validated") {
      setError("Підтверджений профіль захищено від перезапису. Створіть окремий профіль для нової калібровки.");
      return;
    }
    if (!globalThis.confirm(`Застосувати K-factor ${calculation.result.kFactor.toFixed(4)} до профілю «${profile.name}»? Поточне значення буде замінено.`)) return;
    setSaving(true);
    setError("");
    try {
      await repository.save({
        ...profile,
        kFactor: calculation.result.kFactor,
        parameterSource: "calibrated",
        calibration: {
          calibratedAt: new Date().toISOString(),
          measuredFlatLength: Number(measured),
          sampleCount: 1,
          ...(notes.trim() ? { notes: notes.trim() } : {})
        }
      });
      await onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не вдалося зберегти калібрування");
    } finally {
      setSaving(false);
    }
  }

  return <section className="card calibration-panel">
    <div className="section-heading"><div><p className="eyebrow">ТЕХНОЛОГІЧНЕ НАЛАШТУВАННЯ</p><h2>Калібрування K-factor</h2></div><span className="mode-badge">V1</span></div>
    {!profile ? <div className="empty-state">Спочатку виберіть профіль процесу. Калібрування використовує його товщину та внутрішній радіус.</div> : <>
      <p className="section-help">Тестова деталь має бути виміряна за зовнішніми розмірами до теоретичних гострих перетинів. Усі розміри — в мм.</p>
      <div className="calibration-context"><strong>{profile.name}</strong><span>{profile.material.name}{profile.material.grade ? ` · ${profile.material.grade}` : ""} · t={profile.thickness} мм · R={profile.insideRadius} мм · {profile.tooling.punchId}/{profile.tooling.dieId}</span><small>Спосіб: {profile.formingMethod}. Один спільний K-factor для всіх згинів.</small></div>
      <div className="calibration-controls">
        <label className="form-field"><span>Кількість згинів</span><input type="number" min="1" max="12" value={angles.length} onChange={e => setBendCount(Number(e.target.value))}/></label>
        {legs.map((value, i) => <label className="form-field" key={`leg-${i}`}><span>Зовнішня полиця {i + 1}, мм</span><input type="number" min="0" step="0.01" value={value} onChange={e => setLegs(current => current.map((v,j) => i === j ? e.target.value : v))}/></label>)}
        {angles.map((value, i) => <label className="form-field" key={`angle-${i}`}><span>Кут згину {i + 1}, °</span><input type="number" min="0.1" max="179.9" step="0.1" value={value} onChange={e => setAngles(current => current.map((v,j) => i === j ? e.target.value : v))}/></label>)}
        <label className="form-field"><span>Фактична довжина заготовки, мм</span><input type="number" min="0.001" step="0.001" value={measured} onChange={e => setMeasured(e.target.value)}/></label>
        <label className="form-field calibration-notes"><span>Примітки до тесту</span><textarea rows={2} value={notes} onChange={e => setNotes(e.target.value)}/></label>
      </div>
      {calculation?.error && <div className="alert error-box">{calculation.error}</div>}
      {calculation?.result && <div className="calibration-result"><span>Розрахований effective K-factor</span><strong>{calculation.result.kFactor.toFixed(4)}</strong><small>Поточне значення: {profile.kFactor.toFixed(4)} · Різниця: {(calculation.result.kFactor-profile.kFactor).toFixed(4)}</small></div>}
      {profile.status === "validated" ? <div className="alert error-box">Цей профіль має статус «Підтверджений» і не буде перезаписаний. Створіть окремий профіль зі статусом «Попередній» для результату нового тесту.</div> : <button className="primary-button" disabled={!calculation?.result || saving || !repository} onClick={() => void applyCalibration()}>{saving ? "Збереження…" : "Підтвердити та оновити профіль"}</button>}
      {error && <p className="error">{error}</p>}
      <p className="caption">Результат стосується лише цього матеріалу, товщини, оснащення та способу формування. V1 використовує одну виміряну тестову деталь і не оцінює похибку вимірювання чи повторюваність.</p>
    </>}
  </section>;
}
