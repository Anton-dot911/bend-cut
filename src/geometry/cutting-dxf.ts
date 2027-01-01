import { getDerivedGeometryStatus } from "./document";
import type { DrawingDocumentV3 } from "./document";

/** ASCII DXF R2000, model space in mm. Only the validated nominal cutting projection is read. */
export function serializeCuttingDxf(document: DrawingDocumentV3): string {
  if (document?.schemaVersion !== 3) throw new Error("DXF requires DrawingDocument V3");
  const status = getDerivedGeometryStatus(document);
  if (status.status !== "VALID") throw new Error("DXF blocked: " + status.status + ": " + status.errors.join("; "));
  const lines: string[] = [];
  const pair = (code: number, value: string | number) => {
    if (typeof value === "number" && !Number.isFinite(value)) throw new Error("Nonfinite DXF number");
    lines.push(String(code), String(value));
  };
  let handle = 0x100;
  const entity = (kind: "LINE" | "ARC" | "CIRCLE") => {
    pair(0, kind); pair(5, (handle++).toString(16).toUpperCase());
    pair(100, "AcDbEntity"); pair(8, "0");
    pair(100, kind === "LINE" ? "AcDbLine" : "AcDbCircle");
  };
  const center = (x: number, y: number) => { pair(10, x); pair(20, y); pair(30, 0); };
  const angle = (value: number) => {
    const remainder = value % 360;
    return remainder < 0 ? remainder + 360 : remainder;
  };
  pair(0, "SECTION"); pair(2, "HEADER");
  pair(9, "$ACADVER"); pair(1, "AC1015");
  pair(9, "$INSUNITS"); pair(70, 4);
  pair(9, "$MEASUREMENT"); pair(70, 1);
  pair(0, "ENDSEC"); pair(0, "SECTION"); pair(2, "ENTITIES");
  for (const contour of document.cuttingGeometry.contours) {
    for (const segment of contour.segments) {
      if (segment.kind === "LINE") {
        entity("LINE"); center(segment.start.x, segment.start.y);
        pair(11, segment.end.x); pair(21, segment.end.y); pair(31, 0);
      } else if (segment.kind === "ARC") {
        entity("ARC"); center(segment.center.x, segment.center.y); pair(40, segment.radius);
        pair(100, "AcDbArc");
        // DXF arcs always travel CCW about +Z. Reverse endpoints for a CW source.
        pair(50, angle(segment.direction === "ccw" ? segment.startAngleDeg : segment.endAngleDeg));
        pair(51, angle(segment.direction === "ccw" ? segment.endAngleDeg : segment.startAngleDeg));
      } else throw new Error("Unsupported cutting segment");
    }
  }
  for (const hole of document.cuttingGeometry.circles) {
    entity("CIRCLE"); center(hole.center.x, hole.center.y); pair(40, hole.radius);
  }
  pair(0, "ENDSEC"); pair(0, "EOF");
  return lines.join("\r\n") + "\r\n";
}
