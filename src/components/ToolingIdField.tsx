import { useEffect, useState } from "react";
import type { ToolingItem, ToolingKind } from "../core/tooling-item";
import { createIndexedDbToolingRepository } from "../storage/tooling-repository";

export default function ToolingIdField({ kind, label, value, onChange, required }: {
  kind: ToolingKind; label: string; value: string; onChange: (value: string) => void; required?: boolean;
}) {
  const [items, setItems] = useState<ToolingItem[]>([]);
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    try {
      const repository = createIndexedDbToolingRepository();
      void repository.list(kind).then(records => { if (active) setItems(records); })
        .catch(error => { if (active) setLoadError(error instanceof Error ? error.message : "Не вдалося завантажити каталог"); })
        .finally(() => { if (active) setLoading(false); });
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Каталог оснастки недоступний");
      setLoading(false);
    }
    return () => { active = false; };
  }, [kind]);

  const selectedItem = items.find(item => item.id === value);
  const selectedIsKnown = !!selectedItem;
  return <div className="form-field">
    <label htmlFor={`tooling-${kind}`}><span>{label} — ідентифікатор</span></label>
    {items.length > 0 && <select id={`tooling-${kind}`} value={selectedIsKnown ? value : ""} onChange={event => onChange(event.target.value)}>
      <option value="">Вибрати з каталогу…</option>
      {items.map(item => <option key={item.id} value={item.id}>{item.id} — {item.name}</option>)}
    </select>}
    <input aria-label={`${label}: ручний ідентифікатор`} value={value} onChange={event => onChange(event.target.value)} required={required} placeholder="Введіть ID вручну або виберіть вище"/>
    {selectedItem && <small className="tooling-reference-ok">З каталогу: {selectedItem.name}{selectedItem.manufacturer ? " · " + selectedItem.manufacturer : ""}{selectedItem.model ? " · " + selectedItem.model : ""}</small>}
    {value && !loading && !selectedIsKnown && !loadError && <small className="tooling-reference-warning">ID не знайдено серед {kind === "punch" ? "пуансона" : "матриць"} каталогу; ручне або старе значення буде збережено.</small>}
    {loadError && <small className="muted">Каталог недоступний — можна ввести ID вручну.</small>}
  </div>;
}
