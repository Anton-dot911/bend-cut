import { analyticSegmentStart, analyticSegmentEnd, analyticArcSweepDegrees } from "./analytic-contours";
import { getDerivedGeometryStatus } from "./document";
import type { DrawingDocumentV3 } from "./document";
import type { PerimeterBendAxis } from "./perimeter-stepped";

/** Flat-pattern technical view. Geometry is nominal, drawing labels are not cutting entities. */
export function serializePerimeterDrawingSvg(document: DrawingDocumentV3, axes: PerimeterBendAxis[]): string {
  const status = getDerivedGeometryStatus(document);
  if (status.status !== "VALID") throw new Error("Drawing blocked: " + status.status);
  const outer = document.analyticContourSet.contours.find(c => c.role === "outer");
  if (!outer || outer.segments.some(s => s.kind !== "line")) throw new Error("Expected a stepped LINE perimeter");
  const points = outer.segments.map(analyticSegmentStart);
  const minX = Math.min(...points.map(p => p.x)), maxX = Math.max(...points.map(p => p.x));
  const minY = Math.min(...points.map(p => p.y)), maxY = Math.max(...points.map(p => p.y));
  const w = maxX - minX, h = maxY - minY;
  const font = Math.max(w, h) / 65;
  const margin = font * 5, row = font * 1.65;
  const left = minX - margin, top = -maxY - margin;
  const sheetWidth = Math.max(w + 2 * margin, 53 * font);
  const sheetHeight = h + 2 * margin + row * (axes.length + 2);
  const result: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<svg xmlns="http://www.w3.org/2000/svg" width="${sheetWidth}mm" height="${sheetHeight}mm" viewBox="${left} ${top} ${sheetWidth} ${sheetHeight}">`,
    `<rect x="${left}" y="${top}" width="${sheetWidth}" height="${sheetHeight}" fill="white"/>`,
    `<g fill="none" stroke="#111827" stroke-width="${font / 9}" transform="scale(1 -1)">`
  ];
  for (const contour of document.analyticContourSet.contours) {
    const start = analyticSegmentStart(contour.segments[0]);
    let path = `M ${start.x} ${start.y}`;
    for (const segment of contour.segments) {
      const end = analyticSegmentEnd(segment);
      path += segment.kind === "line" ? ` L ${end.x} ${end.y}` :
        ` A ${segment.radius} ${segment.radius} 0 ${analyticArcSweepDegrees(segment) > 180 ? 1 : 0} ${segment.direction === "ccw" ? 1 : 0} ${end.x} ${end.y}`;
    }
    result.push(`<path d="${path} Z"/>`);
  }
  for (const hole of document.circularHoles) {
    result.push(`<circle cx="${hole.center.x}" cy="${hole.center.y}" r="${hole.radius}"/>`);
  }
  for (const axis of axes) {
    result.push(`<line x1="${axis.start.x}" y1="${axis.start.y}" x2="${axis.end.x}" y2="${axis.end.y}" stroke="${axis.direction === "up" ? "#2563eb" : "#b45309"}" stroke-dasharray="${font / 2} ${font / 3}"/>`);
  }
  result.push("</g>", `<g font-family="sans-serif" font-size="${font}" fill="#111827">`);
  const text = (x: number, y: number, value: string) => result.push(`<text x="${x}" y="${y}">${value}</text>`);
  text(minX, top + font * 1.5, "BEND-CUT | Розгортка для згинання");
  text(minX, top + font * 3, `Габарит X × Y: ${w.toFixed(3)} × ${h.toFixed(3)} мм`);
  const edgeNames = { left: "Ліва", right: "Права", bottom: "Нижня", top: "Верхня" };
  const axisText = (axis: PerimeterBendAxis, index: number) => {
    const label = `B${index + 1}`;
    text((axis.start.x + axis.end.x) / 2, -(axis.start.y + axis.end.y) / 2 - font * 0.25, label);
    text(minX, -minY + margin + row * (index + 1),
      `${label}: ${edgeNames[axis.edge]} ${axis.bendIndex + 1} · ${axis.direction === "up" ? "ВГОРУ" : "ВНИЗ"} ${axis.angleDeg}°`);
  };
  axes.forEach(axisText);
  text(minX, -minY + margin + row * (axes.length + 1), "Штрихові осі BA — не контури різу.");
  result.push("</g></svg>");
  return result.join("\n");
}
