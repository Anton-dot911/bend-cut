# Bend-Cut — Project State / Handoff

**Last updated:** 2026-12-29  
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
- Canonical Drawing Document V1 (`src/geometry/document.ts`): versioned mm-based document, validated contour and cutting payloads, separate explicit drawing-only bend lines, dimensions, and notes.
- Drawing Document Persistence V1 (`src/storage/drawing-document-repository.ts`): dedicated IndexedDB database `bend-cut-drawing-documents`; save/upsert, get, list, delete; validation before write and after read; clone isolation; rejects corrupted records and unsupported document schema versions.
- Rectangular blank conversion V1 (`src/geometry/rectangular-part.ts`): maps an existing rectangular blank to canonical contours and document; supports rectangular inner through-openings with topology validation.
- Calculator-to-document workflow V1 (`src/geometry/calculator-document.ts`): maps tangent-to-tangent calculator geometry and an explicit blank width into a square-ended rectangular blank and canonical `DrawingDocument`.
- `FlatPatternCalculator` now offers explicit local document creation/saving through `createIndexedDbDrawingDocumentRepository`; each save gets a unique document ID.
- Saved Drawing Documents V1: user-facing IndexedDB list, open/reload, delete, and polygon contour preview.
- Analytic curve foundation V1 (`src/geometry/curves.ts`): exact circle and arc primitives, directional sweep and arc-length calculations, preview-only arc tessellation, and exact circular-hole containment/overlap validation against a polygon outer boundary.

## 3. Important invariants
- Cutting payload contains only validated outer/inner contours, including holes and cutouts.
- Bend lines, dimensions, notes, text, centerlines, and construction geometry are excluded from cutting geometry.
- Analytic circles remain exact primitives; preview tessellation is display-only and must never be used as cutting geometry.

## 4. Not implemented
- Analytic circle/arc primitives and standalone circular-hole validation are implemented in src/geometry/curves.ts. They are not yet integrated into DrawingDocument, IndexedDB, document preview, or cutting output.
- User-facing saved-document list/open/delete panel with basic polygon contour preview. Dimensions, notes, and bend lines are not yet rendered.
- General production flat-pattern generation with bend reliefs and bend-aware edge treatment.
- Automatic mapping of outside-dimension calculator mode to contour coordinates.

- Mobile 2D drawing editor, rendering, selection, pan/zoom, numeric editing, undo/redo.
- DXF export and external AutoCAD/CAM validation.
- Finished/bent-part drawing.
- Full press-brake process planning, bend sequencing, collision analysis, tooling simulation, CNC G-code.
- Cloud sync and drawing-document backup/export.

## 5. Next development sequence
1. Add analytic circle/arc entities and exact circular-hole support.
2. Add a saved-document list/open workflow and a preview based on the canonical document.
3. Build a mobile 2D editor with numeric geometry editing.
4. Add explicitly entered bend lines, dimensions, notes, and undo/redo.
5. Implement cutting-only DXF export and verify in AutoCAD/CAM.
6. Add finished-part drawing after the core workflow is reliable.

## 6. Engineering conventions and safeguards
- Units are mm; contour closure is implicit.
- Polygon coordinates are preserved without normalization or silent repair.
- Bend lines are explicit drawing-only entities with manual provenance; never inferred from contour edges or BA midpoint.
- Cutting export may consume only validated `cuttingGeometry`.
- DXF is not G-code.
- Local browser data is not cloud-synchronized or automatically backed up.
- User reviews and merges PRs manually; never merge without explicit approval.
- Do not claim tests/build/deployment passed unless verified.
