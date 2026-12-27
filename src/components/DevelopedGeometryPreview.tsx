import type { GeometryDocument } from "../geometry/types";

type Props = { geometry: GeometryDocument };

export default function DevelopedGeometryPreview({ geometry }: Props) {
  const totalLength = geometry.developedPath.totalLength;
  const left = 18;
  const right = 322;
  const width = right - left;
  const xAt = (value: number) => left + (value / totalLength) * width;

  return <section className="pattern-visual developed-preview">
    <h3>Плоска розгортка · осі згину (припущення V1)</h3>
    <svg viewBox="0 0 340 88" role="img" aria-label="Колінеарна модель розгортки з зонами та припущеними осями згину">
      {geometry.bendStations.map((bend) => {
        const x1 = xAt(bend.zoneStart);
        const x2 = xAt(bend.zoneEnd);
        const stationX = xAt(bend.station);
        return <g key={bend.id}>
          <rect x={x1} y="29" width={Math.max(1, x2 - x1)} height="26" rx="2" fill="#dbeafe" />
          <line x1={stationX} y1="18" x2={stationX} y2="65" stroke="#1d4ed8" strokeWidth="1.5" strokeDasharray="3 2" />
          <text x={stationX} y="13" textAnchor="middle" fontSize="9" fill="#1d4ed8">В{bend.bendIndex + 1}</text>
        </g>;
      })}
      <line x1={left} y1="42" x2={right} y2="42" stroke="#334155" strokeWidth="2.5" />
      <line x1={left} y1="34" x2={left} y2="50" stroke="#334155" strokeWidth="1.5" />
      <line x1={right} y1="34" x2={right} y2="50" stroke="#334155" strokeWidth="1.5" />
      <text x={left} y="77" textAnchor="start" fontSize="9" fill="currentColor">0</text>
      <text x={right} y="77" textAnchor="end" fontSize="9" fill="currentColor">{totalLength.toFixed(2)} мм</text>
    </svg>
    <p>BA-зони позначені синім; пунктирна лінія проходить через середину BA-зони та прийнята як фізична вісь згину за поточним припущенням. Це довідкова схема, не контур різання і не підтверджена прив’язка до конкретного преса.</p>
  </section>;
}
