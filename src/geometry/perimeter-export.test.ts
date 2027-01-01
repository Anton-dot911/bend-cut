import { describe, expect, it } from "vitest";
import { buildSteppedPerimeter } from "./perimeter-stepped";
import { buildPerimeterCutoutDocument } from "./perimeter-cutouts";
import { serializeCuttingDxf } from "./cutting-dxf";
import { serializePerimeterDrawingSvg } from "./perimeter-drawing-svg";
import { buildDrawingDocumentV3 } from "./document";

const fixture = () => {
  const perimeter = buildSteppedPerimeter({
    thickness: 1.2, baseWidth: 100, baseHeight: 60,
    edges: { left: { bends: [{ insideRadius: 1.2, kFactor: 0.35, angleDeg: 90, direction: "down", straightLength: 20 }] },
      right: { bends: [] }, bottom: { bends: [] }, top: { bends: [] } }
  }, { left: [{ startTrim: 1, endTrim: 2 }, { startTrim: 1, endTrim: 2 }], right: [], bottom: [], top: [] });
  const { document } = buildPerimeterCutoutDocument(perimeter, [
    { kind: "rectangle", x: 20, y: 15, width: 50, height: 20, radius: 4 },
    { kind: "circle", x: 10, y: 10, diameter: 7.5 }
  ]);
  return { perimeter, document };
};
function groups(dxf: string): [number, string][] {
  const rows = dxf.trimEnd().split(/\r?\n/);
  return Array.from({ length: rows.length / 2 }, (_, i) => [Number(rows[2*i]), rows[2*i+1]]);
}
describe("nominal perimeter exports", () => {
  it("serializes only exact LINE ARC CIRCLE in millimetres, even with drawing entities", () => {
    const { document } = fixture();
    document.drawingEntities.push({ id: "note", kind: "note", position: { x: 1, y: 2 }, text: "DO NOT EXPORT" });
    document.drawingEntities.push({ id: "bend", kind: "bend-line", start: { x: 5, y: 0 }, end: { x: 5, y: 10 }, direction: "down", source: { type: "manual", id: "bend-source" } });
    const dxf = serializeCuttingDxf(document);
    const pairs = groups(dxf);
    expect(pairs).toContainEqual([9, "$INSUNITS"]);
    expect(pairs[pairs.findIndex(p => p[1] === "$INSUNITS") + 1]).toEqual([70, "4"]);
    const entities = pairs.filter(([code, value]) => code === 0 && !["SECTION", "ENDSEC", "EOF"].includes(value)).map(p => p[1]);
    expect(entities.filter(e => e === "LINE")).toHaveLength(document.cuttingGeometry.contours.flatMap(c => c.segments).filter(s => s.kind === "LINE").length);
    expect(entities.filter(e => e === "ARC")).toHaveLength(4);
    expect(entities.filter(e => e === "CIRCLE")).toHaveLength(1);
    expect(pairs).toContainEqual([40, "3.75"]);
    expect(dxf).not.toContain("DO NOT EXPORT");
    expect(entities.every(e => ["LINE", "ARC", "CIRCLE"].includes(e))).toBe(true);
    expect(serializeCuttingDxf(document)).toBe(dxf);
  });
  it("rejects modified derived geometry", () => {
    const { document } = fixture();
    document.cuttingGeometry.circles[0].radius = 2;
    expect(() => serializeCuttingDxf(document)).toThrow(/STALE/);
  });
  it("rejects invalid source geometry", () => {
    const { document } = fixture();
    document.circularHoles[0].radius = 100;
    expect(() => serializeCuttingDxf(document)).toThrow(/INVALID/);
  });
  it("reverses CW arc endpoints without changing the arc locus", () => {
    const { document } = fixture();
    const inner = document.analyticContourSet.contours[1];
    inner.segments = [...inner.segments].reverse().map(s => s.kind === "line" ?
      { ...s, start: s.end, end: s.start } :
      { ...s, startAngleDeg: s.endAngleDeg, endAngleDeg: s.startAngleDeg, direction: "cw" as const });
    const reversed = buildDrawingDocumentV3(document.analyticContourSet, document.circularHoles);
    const pairs = groups(serializeCuttingDxf(reversed));
    expect(pairs).toContainEqual([50, "270"]);
    expect(pairs).toContainEqual([51, "0"]);
  });
  it("keeps bend axes and drawing text in the separate SVG", () => {
    const { perimeter, document } = fixture();
    const svg = serializePerimeterDrawingSvg(document, perimeter.bendAxes);
    expect(svg).toContain("ВНИЗ 90°");
    expect(svg).toContain("stroke-dasharray");
    expect(svg).toContain(" A 4 4 ");
    expect(svg).toContain('r="3.75"');
    expect(svg).toContain(perimeter.width.toFixed(3));
  });
});
