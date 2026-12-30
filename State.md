# Bend-Cut — Project State / Handoff

**Last updated:** 2026-12-30  
**Repository:** `Anton-dot911/bend-cut`  
**Default branch:** `main`  
**Production URL:** https://bend-cut.vercel.app/

## 1. Product purpose
Bend-Cut is a mobile-first sheet-metal assistant focused on 2D part geometry, flat patterns, technical drawings, and nominal cutting DXF. Target use is iPhone/tablet with local offline work and later desktop continuation.

Immediate workflow:

`Part geometry → Flat pattern → Technical drawing → Cutting DXF → AutoCAD / CAM`

A full technological bend-operation model is deferred.

## 2. Fundamental geometry invariant
All drawings and DXF files produced by Bend-Cut represent and preserve the **nominal geometry of the part and its exact specified dimensions**.

- Current application behavior does not generate cutting toolpaths.
- Current application behavior does not apply kerf compensation or offset contours.
- Future DXF export must contain nominal 1:1 geometry in millimetres, with no kerf compensation.
- Toolpath generation, cutting-side selection, lead-in/lead-out, and kerf compensation are separate future CAM-stage concerns.
- If external CAM applies compensation, the DXF from Bend-Cut must remain nominal and uncompensated to prevent double compensation.

## 3. Implemented on main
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
- Analytic contour segment model contract.
- PR #45 merged: exact line/arc primitives, pairwise intersection predicates, connectivity, and per-contour self-intersection validation.
- PR #46 merged: analytic point-in-contour classification and cross-contour containment/nesting validation, including boundary contact/crossing detection and rejection of touching, overlapping, or nested inner openings.
- PR #48 merged: documentation invariant requiring nominal geometry and exact dimensions in drawings and DXF; current application does not generate toolpaths or apply kerf compensation.
- PR #49 merged: State.md handoff updated to record PR #48 and retain the nominal-geometry invariant.
- PR #51 merged: versioned analytic cutting-geometry contract, source-correspondence rules, nominal geometry semantics, DXF mapping requirements, and test matrix documented.
- PR #52 merged: analytic cutting geometry V1 runtime builder and strict correspondence validator for exact LINE/ARC/CIRCLE geometry.
- PR #53 in progress: DrawingDocument V3, IndexedDB V3 compatibility, analytic preview, and regression tests.

## 4. Current work
- PR #50 is merged; it records PR #49 in the handoff.
- PR #51 (current proposal): define the versioned analytic cutting-geometry contract before implementing its runtime builder and validator.
- No application code is changed in PR #51; this is an explicit schema and validation contract to constrain the next code increment.

## 5. Important invariants
- Cutting geometry is nominal geometry, not a compensated machine toolpath.
- Cutting payload contains only validated outer/inner cutting contours and exact circular holes or supported analytic segments.
- Bend lines, bend zones, dimensions, notes, text, centerlines, and construction geometry are excluded from cutting geometry.
- Manufacturing geometry remains exact. SVG tessellation is display-only and must never be used as cutting geometry or topology certification.
- Polygon coordinates and analytic parameters are preserved; no coordinate snapping, normalization, or silent repair.
- V1/V2 documents remain unchanged and are not automatically migrated. V3 is a separate schema with analyticContourSet; it does not synthesize polygon contours.
- DXF export is not implemented. Future output must preserve nominal dimensions and native LINE/ARC/CIRCLE entities, without kerf compensation.

## 6. Not implemented
- DrawingDocument V3 integration and IndexedDB support for analytic contours and cutting geometry.
- DrawingDocument V3 integration and IndexedDB support for analytic contours.
- Analytic contour preview integration.
- General production flat-pattern generation with bend reliefs and bend-aware edge treatment.
- Full mobile 2D editor: pan/zoom, selection, numeric editing, dimensions, notes, explicit bend lines, undo/redo.
- Nominal cutting DXF serialization and external AutoCAD/CAM validation.
- Cutting toolpath generation and kerf compensation.
- Finished/bent-part drawing.
- Full press-brake process planning, bend sequencing, collision analysis, tooling simulation, CNC G-code.
- Cloud sync and drawing-document backup/export.

## 7. Next development sequence
1. Define and implement versioned cutting geometry that preserves exact LINE/ARC/CIRCLE entities and source correspondence.
2. Add DrawingDocument V3 and IndexedDB support without rewriting V1/V2 records.
3. Add analytic contour preview using display-only tessellation.
4. Implement nominal cutting-only DXF export with native LINE/ARC/CIRCLE entities; validate dimensions in AutoCAD/CAM.
5. Treat CAM toolpath generation and kerf compensation as a separate future scope.

## 8. Engineering conventions and safeguards
- Units are mm; polygon closure is implicit.
- Bend lines are explicit drawing-only entities with manual provenance; never inferred from contour edges or BA midpoint.
- Cutting export may consume only validated nominal cutting geometry.
- No kerf compensation or toolpath offsets are applied by the current application.
- DXF is not G-code.
- Local browser data is not cloud-synchronized or automatically backed up.
- User reviews and merges PRs manually; never merge without explicit approval.
- Do not claim tests/build/deployment passed unless verified.
