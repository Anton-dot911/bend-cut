import type { FormedSection } from "./formed-perimeter";

/** Separate drawing-only export of two mid-base sections at a common scale. */
export function serializeFormedSectionsSvg(sections: FormedSection[]): string {
  if (sections.length !== 2) throw new Error("Expected XZ and YZ sections");
  const size = Math.max(...sections.map(s => Math.max(s.bounds.maxX - s.bounds.minX, s.bounds.maxZ - s.bounds.minZ)));
  const font = Math.max(size / 55, 0.5), pad = font * 2;
  const width = Math.max(size + 2 * pad, font * 64);
  let cursor = font * 4;
  const rows: string[] = [];
  for (const section of sections) {
    const { minX, maxX, minZ, maxZ } = section.bounds;
    const sectionWidth = maxX - minX, sectionHeight = maxZ - minZ;
    rows.push(`<text x="${pad}" y="${cursor}">${section.axis} · переріз по центру основи · ${sectionWidth.toFixed(3)} × ${sectionHeight.toFixed(3)} мм</text>`);
    cursor += font * 1.4;
    rows.push(`<g transform="translate(${pad-minX} ${cursor+maxZ}) scale(1 -1)" fill="none" stroke="#111827" stroke-width="${Math.min(font / 10, 0.25)}" stroke-linecap="round">`);
    for (const c of section.curves) {
      const path = `M ${c.start.x} ${c.start.y} ` + (c.kind === "line" ? `L ${c.end.x} ${c.end.y}` :
        `A ${c.radius} ${c.radius} 0 ${Math.abs(c.sweepRad) > Math.PI ? 1 : 0} ${c.sweepRad > 0 ? 1 : 0} ${c.end.x} ${c.end.y}`);
      rows.push(`<path d="${path}"/>`);
    }
    rows.push("</g>");
    cursor += sectionHeight + pad + font * 2;
  }
  rows.push(`<text x="${pad}" y="${cursor}">Без отворів і вирізів; не повне креслення деталі.</text>`);
  const height = cursor + pad;
  return ['<?xml version="1.0" encoding="UTF-8"?>',
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 ${width} ${height}">`,
    `<rect width="${width}" height="${height}" fill="white"/>`,
    `<g font-family="sans-serif" font-size="${font}" fill="#111827"><text x="${pad}" y="${font*2}">BEND-CUT | Профілі готової деталі</text>`,
    ...rows, "</g></svg>"].join("\n");
}
