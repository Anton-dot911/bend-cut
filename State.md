# Bend-Cut — Project State / Handoff

**Last updated:** 2026-12-28  
**Repository:** `Anton-dot911/bend-cut`  
**Default branch:** `main`  
**Production URL:** https://bend-cut.vercel.app/

## 1. Product purpose

Bend-Cut is a mobile-first sheet-metal assistant focused on 2D part geometry, flat patterns, technical drawings, and cutting DXF. Target use is iPhone/tablet with local offline work and later desktop continuation.

Immediate workflow:

`Part geometry → Flat pattern → Technical drawing → Cutting DXF → AutoCAD / CAM`

A full technological bend-operation model is deferred.

## 2. Implemented foundations

- BA, OSSB, BD, multi-bend flat-pattern length, and measured K-factor calibration.
- Local process profiles, punch/die catalogs, JSON backup/restore.
- Offline-capable React/Vite PWA with IndexedDB.
- Geometry Engine V1: developed reference path, bend stations, rectangular blank.
- Geometry Engine V2: polygon contours with one outer and zero or more inner rings; topology validation.
- Cutting-only vector model with `CUT_OUTER` and `CUT_INNER`.
- Existing `PartDrawing` model with separately supplied bend-axis features.
- **Canonical Drawing Document V1** (`src/geometry/document.ts`):
  - versioned mm-based document;
  - embedded validated contour set and cutting-only geometry;
  - separate drawing-only entities: explicit bend lines, dimensions, and notes;
  - unique IDs, geometry, provenance, source correspondence, and runtime validation;
  - builder deep-copies inputs and rejects invalid documents.

The canonical document is a data foundation only. It is not yet wired to editor UI, persistence, flat-pattern calculation output, or DXF serialization.

## 3. Important invariant

The cutting payload contains only validated outer/inner contours, including holes and cutouts. Bend lines, dimensions, notes, text, centerlines, and construction geometry are excluded from cutting geometry and must never enter cutting DXF.

## 4. Not implemented

- General production flat-pattern generation with reliefs, holes, cutouts, and bend-aware edge treatment.
- Automatic mapping of calculator output to arbitrary 2D contour coordinates.
- Mobile 2D drawing editor, rendering, selection, pan/zoom, numeric editing, undo/redo.
- Drawing-document IndexedDB persistence and schema migration.
- DXF export and external AutoCAD/CAM validation.
- Finished/bent-part drawing.
- Full press-brake process planning, bend sequencing, collision analysis, tooling simulation, CNC G-code.

## 5. Next development sequence

1. Connect canonical drawing documents to local persistence with explicit schema versioning/migration.
2. Define and implement the first supported flat-pattern generation cases.
3. Build mobile 2D editor and SVG preview over the canonical document.
4. Add drawing tools and numeric editing.
5. Implement cutting-only DXF export and verify in AutoCAD/CAM.
6. Add finished-part drawing after the core workflow is reliable.

## 6. Engineering conventions and safeguards

- Units are mm; contour closure is implicit.
- Polygon coordinates are preserved without normalization or silent repair.
- Bend lines are explicit drawing-only entities with manual provenance; never infer from contour edges or BA midpoint.
- Cutting export may consume only validated `cuttingGeometry`.
- DXF is not G-code.
- Local browser data is not cloud-synchronized or automatically backed up.
- User reviews and merges PRs manually; never merge without explicit approval.
- Do not claim tests/build/deployment passed unless verified.
