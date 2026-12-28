# Bend-Cut

Bend-Cut is a mobile-first sheet-metal engineering assistant for creating 2D part geometry, flat-pattern drawings, technical drawing information, and cutting DXF files.

## Current priority
Deliver a reliable workflow:

`Part geometry → Flat pattern → Technical drawing → Cutting DXF → AutoCAD / CAM`

The immediate focus is drawing and cutting, not a full technological bend-operation model. The application is intended for iPhone/tablet use with local offline work and later continuation on desktop.

## Implemented foundation
- Sheet-metal bend calculations: BA, OSSB, BD, multi-bend flat-pattern length, and measured K-factor calibration.
- Local process profiles and punch/die catalogs with backup/restore.
- PWA with IndexedDB and offline asset caching.
- Geometry Engine V1: developed reference path, bend stations, and rectangular blank boundary.
- Geometry Engine V2: validated polygon contours, cutting-only geometry, and part drawing composition.
- Canonical Drawing Document V1: versioned mm-based document with validated contours, separate cutting payload, bend lines, dimensions, and notes.
- Drawing Document Persistence V1: validated local IndexedDB save, read, list, and delete using a dedicated database.

Persistence is a data foundation; it is not yet connected to a drawing editor or user-facing document manager. It does not provide cloud sync or backup.

## Cutting DXF invariant
Cutting DXF must contain only validated outer and inner cutting contours, including holes and cutouts. Bend lines, dimensions, text, notes, centerlines, and construction geometry must never enter the cutting export.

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
- [Geometry model](./docs/geometry-model.md)
- [Contour model](./docs/contour-model.md)
- [Cutting geometry](./docs/cutting-geometry.md)
