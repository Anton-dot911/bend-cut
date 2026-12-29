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
- Analytic contour segment model contract documented.

## 3. Latest merged work — PR #44
PR: [#44](https://github.com/Anton-dot911/bend-cut/pull/44) — merged 2026-12-29.
- Defines exact connected line/circular-arc contours, versioning, topology requirements, cutting representation, and test matrix.

## 4. Current work — PR #45
Branch: `feat/analytic-contour-primitives`  
PR: [#45](https://github.com/Anton-dot911/bend-cut/pull/45) — open, not merged.
- Adds typed analytic line and circular-arc contour segment entities.
- Derives arc endpoints analytically from center/radius/angles/direction.
- Adds exact pairwise line-line, line-arc, and arc-arc intersection predicates, including tangency and coincident-circle overlap.
- Validates per-contour segment structure, endpoint continuity, globally unique IDs, and self-intersections.
- Keeps tolerance predicate-only; source coordinates are never snapped or rewritten.
- Does not yet implement cross-contour containment/nesting, cutting geometry, DrawingDocument V3, persistence, or UI preview integration.
- Tests added; execution/build status pending.

## 5. Important invariants
- Cutting payload contains only validated outer/inner cutting contours and exact circular holes or supported analytic segments.
- Bend lines, bend zones, dimensions, notes, text, centerlines, and construction geometry are excluded from cutting geometry.
- Manufacturing geometry remains exact. SVG tessellation is display-only and must never be used as cutting geometry or topology certification.
- Polygon coordinates and analytic parameters are preserved; no coordinate snapping, normalization, or silent repair.
- V1/V2 documents remain unchanged and are not automatically migrated.
- DXF export is not implemented. Future output must preserve native LINE/ARC/CIRCLE entities and contain cutting geometry only.

## 6. Not implemented
- Cross-contour containment and nesting validation for analytic contours.
- Versioned analytic cutting geometry and source correspondence.
- DrawingDocument V3 integration and IndexedDB support for analytic contours.
- Analytic contour preview integration.
- General production flat-pattern generation with bend reliefs and bend-aware edge treatment.
- Full mobile 2D editor: pan/zoom, selection, numeric editing, dimensions, notes, explicit bend lines, undo/redo.
- Cutting DXF export and external AutoCAD/CAM validation.
- Finished/bent-part drawing.
- Full press-brake process planning, bend sequencing, collision analysis, tooling simulation, CNC G-code.
- Cloud sync and drawing-document backup/export.

## 7. Next development sequence
1. Review PR #45 and verify CI/build.
2. Implement cross-contour containment/nesting validation for curved boundaries.
3. Add versioned cutting geometry preserving exact segment entities and source correspondence.
4. Add DrawingDocument V3 and IndexedDB support without rewriting V1/V2 records.
5. Add analytic contour preview using display-only tessellation.
6. Implement cutting-only DXF export with native LINE/ARC/CIRCLE entities and AutoCAD/CAM validation.

## 8. Engineering conventions and safeguards
- Units are mm; polygon closure is implicit.
- Bend lines are explicit drawing-only entities with manual provenance; never inferred from contour edges or BA midpoint.
- Cutting export may consume only validated cutting geometry.
- DXF is not G-code.
- Local browser data is not cloud-synchronized or automatically backed up.
- User reviews and merges PRs manually; never merge without explicit approval.
- Do not claim tests/build/deployment passed unless verified.
