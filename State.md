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

## 2. Implemented on main
- BA, OSSB, BD, multi-bend flat-pattern length, and measured K-factor calibration.
- Local process profiles, punch/die catalogs, JSON backup/restore.
- Offline-capable React/Vite PWA with IndexedDB.
- Geometry Engine V1/V2: developed reference path, bend stations, validated polygon contours, topology validation, and polygon cutting paths.
- Canonical Drawing Document V1 and V2 with local IndexedDB persistence.
- Exact circular through-holes in V2, represented by center/radius entities and a dedicated `CUT_CIRCLES` layer.
- Circular-hole validation against the outer contour, polygon openings, and other circles.
- Saved-document list/open/delete and SVG preview of polygon contours and exact circles.
- Rectangular blank conversion and tangent-to-tangent calculator-to-document workflow.
- Analytic circle/arc primitives and display-only arc sampling.

## 3. Latest merged work — PR #43
PR: [#43](https://github.com/Anton-dot911/bend-cut/pull/43) — merged 2026-12-29.

- DrawingDocument V2 adds exact circular through-holes as center/radius entities.
- Cutting Geometry V2 adds exact `CUT_CIRCLES`; circles are not polygonized for manufacturing.
- Circular-hole validation checks the outer boundary, polygon openings, and other circles.
- IndexedDB supports V1/V2 records without rewriting older records.
- Saved-document preview renders circles using SVG for display only.
- Existing V1 documents remain unchanged; no silent migration.

## 4. Current work — PR #44
Branch: `feat/analytic-contour-segment-model`  
PR: [#44](https://github.com/Anton-dot911/bend-cut/pull/44)  
Status: open; documentation-only design contract. No runtime geometry changes.

- Added `docs/analytic-contour-segment-model.md`.
- Defines exact connected line/circular-arc segments and implicit contour closure.
- Defines schema versioning and backward compatibility with DrawingDocument V1/V2.
- Specifies analytic connectivity, line-arc/arc-arc intersection, tangency, coincident overlap, and curved-contour containment requirements.
- Defines exact cutting representation and one-to-one source correspondence.
- Requires display-only preview tessellation and a deterministic test matrix.

## 5. Important invariants
- Cutting payload contains only validated outer/inner cutting contours and exact circular holes or supported analytic segments.
- Bend lines, bend zones, dimensions, notes, text, centerlines, and construction geometry are excluded from cutting geometry.
- Manufacturing geometry remains exact. SVG tessellation is display-only and must never be used as cutting geometry or topology certification.
- Polygon coordinates and analytic parameters are preserved; no coordinate snapping, normalization, or silent repair.
- V1/V2 documents remain unchanged and are not automatically migrated.
- DXF export is not implemented. Future output must preserve native LINE/ARC/CIRCLE entities and contain cutting geometry only.

## 6. Not implemented
- Connected analytic arc/line contour segments and exact topology validation.
- New DrawingDocument version integrating analytic contours and corresponding cutting geometry.
- General production flat-pattern generation with bend reliefs and bend-aware edge treatment.
- Automatic mapping of outside-dimension calculator mode to contour coordinates.
- Full mobile 2D editor: pan/zoom, selection, numeric editing, dimensions, notes, explicit bend lines, undo/redo.
- Cutting DXF export and external AutoCAD/CAM validation.
- Finished/bent-part drawing.
- Full press-brake process planning, bend sequencing, collision analysis, tooling simulation, CNC G-code.
- Cloud sync and drawing-document backup/export.

## 7. Next development sequence
1. Review PR #44 design contract.
2. Implement analytic line/arc contour primitives and exact topology validation.
3. Add versioned cutting geometry and DrawingDocument support while preserving V1/V2 records.
4. Add robust geometry editing and stale-derived-geometry detection.
5. Implement cutting-only DXF export with native LINE/ARC/CIRCLE entities and AutoCAD/CAM validation.
6. Expand production flat-pattern generation and finished-part drawing.

## 8. Engineering conventions and safeguards
- Units are mm; polygon closure is implicit.
- Bend lines are explicit drawing-only entities with manual provenance; never inferred from contour edges or BA midpoint.
- Cutting export may consume only validated cutting geometry.
- DXF is not G-code.
- Local browser data is not cloud-synchronized or automatically backed up.
- User reviews and merges PRs manually; never merge without explicit approval.
- Do not claim tests/build/deployment passed unless verified.
