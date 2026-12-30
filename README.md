# Bend-Cut

Bend-Cut is a mobile-first sheet-metal engineering assistant for creating 2D part geometry, flat-pattern drawings, technical drawing information, and cutting DXF.

## Current priority
Deliver a reliable workflow:

`Part geometry → Flat pattern → Technical drawing → Cutting DXF → AutoCAD / CAM`

The immediate focus is drawing and cutting, not a full technological bend-operation model. The application is intended for iPhone/tablet use with local offline work and later continuation on desktop.

## Implemented foundation
- Sheet-metal bend calculations: BA, OSSB, BD, multi-bend flat-pattern length, and measured K-factor calibration.
- Local process profiles and punch/die catalogs with backup/restore.
- PWA with IndexedDB and offline asset caching.
- Geometry Engine V1/V2: deterministic developed reference path, bend stations, validated polygon contours, topology validation, and cutting-only polygon paths.
- Canonical Drawing Document V1: versioned mm-based polygon document with separate drawing-only bend lines, dimensions, and notes.
- Canonical Drawing Document V2: exact circular through-holes stored as center/radius entities, with strict topology and clearance validation.
- Cutting Geometry V2: separate `CUT_OUTER`, `CUT_INNER`, and exact `CUT_CIRCLES` layers. Circle tessellation is not used for manufacturing geometry.
- Drawing Document Persistence: local IndexedDB repository supporting V1 and V2 without silent migration.
- Saved Drawing Documents: list, open/reload, delete, polygon and exact-circle SVG preview.
- Rectangular blank conversion and calculator-to-document workflow for tangent-to-tangent mode.
- Analytic circle/arc primitives and display-only preview sampling.
- Analytic contour segment primitives: exact line/arc entities, derived arc endpoints, directional sweep, pairwise line-line/line-arc/arc-arc intersection predicates, connectivity and self-intersection validation. Cross-contour containment/nesting validation now has an analytic point-in-contour and inter-contour intersection implementation; document/cutting integration remains pending.

## Current limitations
The calculator currently creates a square-ended rectangular blank from tangent-to-tangent developed length and explicit width. It does not infer holes, reliefs, bend lines, or dimensions. General production flat-pattern generation, a full 2D editor, DXF serialization, and external AutoCAD/CAM validation remain future work.

## Cutting DXF invariant
Cutting DXF must contain only validated outer and inner cutting contours, including holes and cutouts. Bend lines, dimensions, text, notes, centerlines, and construction geometry must never enter the cutting export. Exact circles must eventually serialize as native DXF CIRCLE entities, not polygon approximations.

## Development
```bash
npm install
npm run dev
npm test
npm run build
```

Relevant project documents:
- [Plan](./Plan.md)
- [State](./State.md)
- [Drawing document model](./docs/drawing-document-model.md)
- [Drawing document persistence](./docs/drawing-document-persistence.md)
- [Analytic curve geometry](./docs/analytic-curves.md)
- [Analytic contour segment model](./docs/analytic-contour-segment-model.md)
- [Geometry model](./docs/geometry-model.md)
- [Contour model](./docs/contour-model.md)
- [Cutting geometry](./docs/cutting-geometry.md)
