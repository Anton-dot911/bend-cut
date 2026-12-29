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

## 2. Implemented on main before current PR
- BA, OSSB, BD, multi-bend flat-pattern length, and measured K-factor calibration.
- Local process profiles, punch/die catalogs, JSON backup/restore.
- Offline-capable React/Vite PWA with IndexedDB.
- Geometry Engine V1/V2: developed reference path, bend stations, validated polygon contours, topology validation, polygon cutting paths.
- Canonical Drawing Document V1 and dedicated IndexedDB repository.
- Rectangular blank conversion and tangent-to-tangent calculator-to-document workflow.
- Saved-document list/open/delete with polygon preview.
- Analytic circle/arc primitives and standalone circular-hole validation (PR #42 merged).

## 3. Current work — PR #43
Branch: `feat/circular-holes-document-v2`  
Commit: `c91a631f432fd603194fded5a7c14dc7329ae435`  
PR: [#43](https://github.com/Anton-dot911/bend-cut/pull/43)  
Status: PR open; Vercel build passed for implementation commit `c91a631f432fd603194fded5a7c14dc7329ae435`. Vitest has not been independently executed in CI.

Proposed changes:
- DrawingDocument V2 with exact `circularHoles` center/radius entities.
- Cutting Geometry V2 with exact `CUT_CIRCLES`, not polygonized circle samples.
- Circular-hole validation against outer contour, polygon inner openings, and other circles.
- Local IndexedDB repository accepts V1 and V2 records in the existing object store; no DB upgrade and no silent migration.
- Saved-document preview/list displays exact circles as SVG circles for display only.
- Added V2 document and repository tests.
- Updated model, persistence, cutting, and analytic-curve documentation.

## 5. Important invariants
- Cutting payload contains only validated outer/inner cutting contours and exact circular holes.
- Bend lines, dimensions, notes, text, centerlines, and construction geometry are excluded from cutting geometry.
- Circle manufacturing geometry is exact center/radius data. SVG rendering is display-only and must never be used as cutting geometry.
- Analytic arcs are not yet connected contour segments and are not supported by DrawingDocument V2 cutting output. The proposed connected-segment contract is documented in `docs/analytic-contour-segment-model.md`.
- V1 documents remain V1 and are not automatically migrated.
- DXF export is not implemented; when added, it must preserve circles as native DXF CIRCLE entities.

## 6. Not implemented
- Connected analytic arc/line contour segments and topology validation.
- General production flat-pattern generation with bend reliefs and bend-aware edge treatment.
- Automatic mapping of outside-dimension calculator mode to contour coordinates.
- Full mobile 2D editor: pan/zoom, selection, numeric editing, dimensions, notes, explicit bend lines, undo/redo.
- Cutting DXF export and external AutoCAD/CAM validation.
- Finished/bent-part drawing.
- Full press-brake process planning, bend sequencing, collision analysis, tooling simulation, CNC G-code.
- Cloud sync and drawing-document backup/export.

## 7. Next development sequence
1. Review and merge PR #44 after inspecting the design contract.
2. Implement analytic line/arc contour primitives and exact topology validation.
3. Add versioned cutting geometry and DrawingDocument support while preserving V1/V2 records.
4. Add robust geometry editing and stale-derived-geometry detection.
5. Implement cutting-only DXF export with native LINE/ARC/CIRCLE entities and AutoCAD/CAM validation.
6. Expand production flat-pattern generation and finished-part drawing.

## 8. Engineering conventions and safeguards
- Units are mm; polygon closure is implicit.
- Polygon coordinates are preserved without normalization or silent repair.
- Bend lines are explicit drawing-only entities with manual provenance; never inferred from contour edges or BA midpoint.
- Cutting export may consume only validated cutting geometry.
- DXF is not G-code.
- Local browser data is not cloud-synchronized or automatically backed up.
- User reviews and merges PRs manually; never merge without explicit approval.
- Do not claim tests/build/deployment passed unless verified.
