import { useMemo, useState } from "react";
import { calculateBendAllowance } from "./core/bend";

export default function App() {
  const [thickness, setThickness] = useState(1.2);
  const [radius, setRadius] = useState(1.5);
  const [angle, setAngle] = useState(90);
  const [k, setK] = useState(0.35);
  const result = useMemo(() => {
    try { return { value: calculateBendAllowance({ thickness, insideRadius: radius, angleDeg: angle, kFactor: k }).bendAllowance, error: "" }; }
    catch (error) { return { value: null, error: error instanceof Error ? error.message : "Invalid input" }; }
  }, [thickness, radius, angle, k]);

  return <main className="shell">
    <header className="topbar"><div className="brand-mark">B</div><div><strong>BEND-CUT</strong><small>Sheet metal engineering calculator</small></div><span className="status">V1 · локальний режим</span></header>
    <section className="intro"><p className="eyebrow">РОЗРАХУНОК ЗГИНАННЯ</p><h1>Параметри згину</h1><p>Розрахунок припуску на згин за моделлю нейтрального шару.</p></section>
    <section className="workspace">
      <div className="card inputs"><h2>Вхідні параметри</h2>
        <Field label="Товщина листа" value={thickness} unit="мм" step="0.1" onChange={setThickness}/>
        <Field label="Внутрішній радіус" value={radius} unit="мм" step="0.1" onChange={setRadius}/>
        <Field label="Кут згину" value={angle} unit="°" step="1" onChange={setAngle}/>
        <Field label="K-factor" value={k} unit="" step="0.01" onChange={setK}/>
        <div className="note"><strong>Важливо для виробництва</strong><br/>K-factor і внутрішній радіус мають відповідати фактичному матеріалу, оснащенню та способу згинання. Значення 0.35 зараз є введеним припущенням, а не підтвердженим параметром процесу.</div>
      </div>
      <div className="card result"><h2>Результат</h2><div className="diagram"><svg viewBox="0 0 340 180" role="img" aria-label="Схема згину"><path d="M38 35 H145 Q165 35 165 55 V125 Q165 145 185 145 H302" fill="none" stroke="#2563eb" strokeWidth="5" strokeLinecap="round"/><path d="M145 18 V35 M165 55 H184" stroke="#94a3b8" strokeDasharray="4 4"/><text x="48" y="22">Сегмент 1</text><text x="190" y="132">Сегмент 2</text><text x="176" y="86" fill="#2563eb">R</text></svg></div>
        <div className="metric"><span>Припуск на згин (BA)</span><strong>{result.value === null ? "—" : result.value.toFixed(3)} <small>мм</small></strong></div>
        {result.error && <p className="error">{result.error}</p>}
        <p className="caption">Результат математичної моделі. Не є підтвердженим виробничим значенням без калібрування.</p>
      </div>
    </section>
    <footer>Наступний крок: BD, розгортка послідовності сегментів і профілі реального виробничого процесу.</footer>
  </main>;
}

function Field({ label, value, unit, step, onChange }: { label: string; value: number; unit: string; step: string; onChange: (v: number) => void }) {
  return <label className="field"><span>{label}</span><div><input type="number" min="0" step={step} value={value} onChange={e => onChange(Number(e.target.value))}/><em>{unit}</em></div></label>;
}