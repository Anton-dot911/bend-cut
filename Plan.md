# Bend-Cut — Product and Implementation Plan

**Planning baseline:** 2026-12-29  
**Repository:** `Anton-dot911/bend-cut`

## 1. Product goal
Build a mobile-first 2D sheet-metal workflow:

`Part geometry → Flat pattern → Technical drawing → Cutting DXF → AutoCAD / CAM`

The user must be able to work on iPhone/tablet, save locally, and continue on desktop. Manufacturing correctness and deterministic geometry take priority. A full technological bend-operation model is deferred.

## 2. Implemented foundations
- BA, OSSB, BD, multi-bend flat-pattern length, and measured K-factor calibration.
- Local process profiles and punch/die catalogs with JSON backup/restore.
- Offline-capable React/Vite PWA with IndexedDB.
- Geometry Engine V1: developed reference path, bend stations, rectangular blank boundary.
- Geometry Engine V2: validated polygon contours, cutting-only paths, and explicit bend-axis features.
- Canonical Drawing Document V1: mm units, versioned contour and cutting payloads, separate drawing-only bend lines, dimensions, and notes.
- Drawing Document Persistence V1: dedicated IndexedDB database, validated CRUD repository, clone isolation, and explicit rejection of unsupported/corrupted documents.
- Rectangular blank conversion V1: maps the existing rectangular blank to canonical polygon geometry; supports multiple non-overlapping rectangular inner openings and validates their containment.

## 3. Canonical document contract
`DrawingDocument` is the shared data boundary for editor, preview, persistence, and export.
- `contourSet`: validated polygon outer boundary and inner openings.
- `cuttingGeometry`: only `CUT_OUTER` and `CUT_INNER`.
- `drawingEntities`: explicit bend lines, dimensions, and notes.
- All coordinates and offsets are millimetres.
- Cutting and drawing-only data remain structurally separate.
- No bend line is inferred from perimeter edges or provisional BA midpoint.
- V1 rejects unsupported geometry rather than silently repairing it.

## 4. Implementation roadmap
### Phase A — Canonical geometry and drawing document
- [x] Audit existing contour, cutting, and part-drawing modules.
- [x] Introduce a canonical document and validation boundary.
- [x] Add local persistence with validation and schema-version rejection.
- [x] Convert rectangular blank output into canonical drawing documents with rectangular inner openings.
- [x] Connect tangent-to-tangent calculator state to deterministic rectangular blank generation and canonical document persistence.
- [x] Add a user-facing saved-document list/open workflow with contour preview and delete action.

### Phase B — Flat-pattern geometry
- Define a bounded set of supported shapes and edge conditions.
- [x] Map tangent-to-tangent calculation results to a constant-width rectangular blank with explicit square ends.
- [x] Implement exact circle/arc primitives and standalone circular-hole validation.
- [ ] Integrate analytic curves into versioned drawing documents, persistence, preview, and cutting geometry without approximating circles as polygons.
- Add manual corrections and stale-derived-geometry detection.
- Add representative engineering test cases.

### Phase C — 2D drawing editor
- [x] Add a basic saved-document polygon contour preview; drawing annotations remain pending.
- Mobile pan, zoom, selection, and inspection.
- Numeric coordinate/dimension editing.
- Drawing dimensions, notes, and explicitly entered bend lines.
- Undo/redo and local save/reopen.
- Keep generated geometry distinct from manual overrides.

### Phase D — Cutting DXF
- Choose a DXF version based on compatibility testing.
- Export 1:1 in millimetres.
- Export only validated outer/inner cutting contours and holes/cutouts.
- Exclude all bend/dimension/text/annotation/construction entities.
- Validate in AutoCAD/CAM.

### Phase E — Finished-part drawing
- Generate a formed-part technical view after flat-pattern and drawing foundations are reliable.

## 5. Engineering constraints
1. Deterministic calculation logic is the numerical source of truth.
2. Never invent or silently insert production parameters.
3. Preserve explicit units and dimension conventions.
4. Keep geometry independent of UI rendering and DXF serialization.
5. Preserve existing IndexedDB records and process-profile behavior.
6. No cloud sync or backup claims.
7. Deliver small, reviewable PRs; repository owner reviews and merges manually.

## 6. Deferred scope
- Full press-brake operation model, process association, bend sequencing, collision analysis, and tooling simulation.
- General-purpose CAD replacement, 3D assembly, CNC G-code.
- AI-generated engineering values and unreviewed process-profile changes.

## 7. Definition of done
- Supported geometry and assumptions documented.
- Deterministic, independently tested geometry.
- Cutting and drawing-only entities structurally separated.
- Existing local data remains compatible.
- Invalid data is explicit; no silent repair.
- Relevant tests/build are run and reported accurately.
- DXF is not called manufacturing-ready before external AutoCAD/CAM validation.
- Changes are proposed through PR; never merge without explicit user approval.
