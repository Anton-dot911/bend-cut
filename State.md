# Bend-Cut — Project State / Handoff

**Last updated:** 2026-12-31  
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
- Canonical Drawing Document V1/V2 with local IndexedDB persistence.
- Exact circular through-holes in V2, represented by center/radius entities and a dedicated `CUT_CIRCLES` layer.
- Circular-hole validation against outer contours, polygon openings, and other circles.
- Saved-document list/open/delete and SVG preview of polygon contours and exact circles.
- Rectangular blank conversion and tangent-to-tangent calculator-to-document workflow.
- Analytic circle/arc primitives and display-only arc sampling.
- Analytic contour segment model with exact LINE/ARC segments, derived arc endpoints, directional sweep, intersection predicates, connectivity, and self-intersection validation.
- Analytic cross-contour containment/nesting validation, including boundary contact/crossing detection and rejection of touching, overlapping, or nested inner openings (PR #46).
- Versioned Analytic Cutting Geometry V1 builder and strict source-correspondence validator for exact LINE/ARC/CIRCLE records (PR #52).
- DrawingDocument V3 with exact analytic contours, native circular-hole records, analytic topology and clearance validation (PR #53).
- IndexedDB repository supports V1/V2/V3 without changing the database version/object store and without migrating or rewriting existing records.
- Saved-document panel previews V3 analytic arcs using display-only tessellation; tessellation is not used for manufacturing geometry.
- Added a synthetic production-style rounded mounting-plate regression fixture: 100 × 60 mm outline with R5 corners, an obround opening, and two exact Ø6 through-holes. It verifies V3 validation and exact cutting-geometry preservation.
- PR #56 merged: read-only derived-geometry status API for V3. It deterministically rebuilds the expected analytic cutting projection in memory and compares it with the stored payload; no source or persisted geometry is modified.
- PR #57 merged: repository reads allow stale V3 records while rejecting invalid source/document data; saved-document list displays `VALID` / `STALE` status. Save operations remain strict and require `VALID`. No automatic regeneration, repair, or persistence mutation.
- PR #58 merged: `replaceAnalyticContourSegments` creates an immutable candidate for a single contour, preserving the contour ID and requiring complete contour-set and cross-contour topology validation. Invalid candidates are rejected; the source object is never mutated.
- PR #59 merged: document-level V3 contour editing returns an immutable candidate while retaining the prior cutting projection (`STALE`); explicit recompute rebuilds the projection and requires full document validation. Neither operation persists data.
- PR #60 merged on 2026-12-31 (merge commit `a9dad24755e977d86283e5a7eff52f5eefc843f2`): saved-document UI provides V3 contour and segment selection, numeric LINE endpoint and ARC center/radius/angle/direction editing, validated candidate application, explicit recompute, and a separate save action enabled only for `VALID` status.

## 4. Current development position
PRs #53 and #55–#61 are merged (PR #61 is the documentation handoff after PR #60). Verify the current main head before implementation. PR #60 is complete; its V3 contour editor UI is part of `main`. The canonical drawing-document layer supports three explicit schema versions:
- V1: polygon contours and drawing-only entities.
- V2: V1 plus exact circular holes.
- V3: exact analytic LINE/ARC contours, exact circular holes, and validated analytic cutting geometry.

V1/V2 records remain compatible and are not silently migrated. V3 does not synthesize polygon approximations.

`getDerivedGeometryStatus(document)` reports:
- `VALID`: source is valid and stored V3 cutting geometry exactly matches its deterministic projection.
- `STALE`: source is valid, but stored cutting geometry no longer matches the current source or has been altered.
- `INVALID`: source geometry or the document's non-derived structure is invalid.

The check is read-only. It does not persist revisions, rewrite records, regenerate cutting geometry, or repair data. V1/V2 retain their existing document-validation semantics and report `VALID` only when their current validator passes.

No claim is made here that the full test suite, local production workflow, or external AutoCAD/CAM validation has passed. Verify these before treating the geometry/export pipeline as production-ready.

## 5. Important invariants
- Cutting geometry is nominal geometry, not a compensated machine toolpath.
- Cutting payload contains only validated outer/inner cutting contours and exact circular holes or supported analytic segments.
- Bend lines, bend zones, dimensions, notes, text, centerlines, and construction geometry are excluded from cutting geometry.
- Manufacturing geometry remains exact. SVG tessellation is display-only and must never be used as cutting geometry or topology certification.
- Coordinates and analytic parameters are preserved; no coordinate snapping, normalization, or silent repair.
- V1/V2 documents remain unchanged and are not automatically migrated. V3 is a separate schema with `analyticContourSet`; it does not synthesize polygon contours.
- DXF export is not implemented. Future output must preserve nominal dimensions and native LINE/ARC/CIRCLE entities, without kerf compensation.

## 6. Not implemented
- Graphical point/handle manipulation, undo/redo, and broader mobile editor interactions. PR #60 adds numeric V3 segment editing and explicit recompute/save controls; stale records remain readable and visibly flagged, and no automatic repair is performed.
- Broader representative production engineering test cases covering multiple real-part profiles, varied holes/cutouts/radii, and manufacturing clearance boundary conditions. The current rounded-plate fixture is synthetic and does not replace validation against an actual production drawing.
- General production flat-pattern generation with bend reliefs and bend-aware edge treatment.
- Full mobile 2D editor: pan/zoom, selection, numeric editing, dimensions, notes, explicit bend lines, undo/redo.
- Nominal cutting DXF serialization and external AutoCAD/CAM validation.
- Cutting toolpath generation and kerf compensation.
- Finished/bent-part drawing.
- Full press-brake process planning, bend sequencing, collision analysis, tooling simulation, CNC G-code.
- Cloud sync and drawing-document backup/export.

## 7. Next development sequence (after the approved perimeter-flange milestone below)
1. Expand representative geometry tests using actual, approved part dimensions and documented clearance/tolerance assumptions. The current synthetic rounded-plate fixture is only a baseline regression case.
2. Add mobile viewport pan/zoom and graphical selection/inspection while preserving exact source geometry; keep SVG tessellation strictly display-only.
3. Add graphical point/handle manipulation and undo/redo with immutable edit candidates, explicit recompute, and VALID-only persistence.
4. Implement nominal cutting-only DXF serialization with native LINE/ARC/CIRCLE entities and strict exclusion of drawing-only entities.
5. Validate DXF dimensions, units, scale, and entity semantics in AutoCAD/CAM using representative production parts.

## 8. Engineering conventions and safeguards
- Units are mm; polygon closure is implicit.
- Bend lines are explicit drawing-only entities with manual provenance; never inferred from contour edges or BA midpoint.
- Cutting export may consume only validated nominal cutting geometry.
- No kerf compensation or toolpath offsets are applied in the current application.
- DXF is not G-code.
- Local browser data is not cloud-synchronized or automatically backed up.
- User reviews and merges PRs manually; never merge without explicit approval.
- Do not claim tests/build/deployment passed unless verified.

## Approved next milestone — parameter-driven perimeter flanges

User approved the limited rectangular-base perimeter-flange MVP on 2026-12-31. The user must be able to reproduce a real sheet-metal drawing manually on iPhone, without importing the drawing. The drawing is a reference for independent verification.

Use one formed-part parameter model as source of truth, not two independent profiles or a precomputed flat blank. Profiles are optional derived cross-sections. Start with a rectangular base and up to four independently enabled edge flanges, one bend per edge. Shared thickness; per-bend internal radius, K-factor, bend angle and direction; explicit flange dimensions and dimension reference convention. Define the base reference convention and bend-angle convention before implementing calculations. Do not assume outside dimensions equal tangent lengths. Explicit corner relief geometry and clearance inputs are required where adjacent flanges meet; reject unsupported or ambiguous combinations rather than silently repairing them. No automatic bend sequencing or collision certification.

Derive nominal flat-pattern geometry deterministically from the formed-part parameters, using existing bend calculations where compatible. Project into validated DrawingDocument V3 with exact LINE/ARC/CIRCLE geometry; drawing-only bend axes must be explicitly defined by the new model and kept separate from cutting entities. Preserve existing V1–V3 records and workflows; do not silently migrate or overwrite manual edits. Define source/derived ownership and stale handling before persistence integration.

Target sequence (approximately 5–8 implementation PRs, preliminary estimate, not a deadline):
1. Audit existing calculation and geometry modules; define versioned formed-part parameter contract, supported cases, dimension conventions, corner rules and independent test matrix.
2. Implement deterministic per-edge development and validation with unit tests.
3. Construct exact flat contour and explicit corner reliefs; validate topology and integrate V3 projection.
4. Add mobile manual input for base, thickness, enabled edges, flange dimensions, per-bend parameters and corner reliefs.
5. Add preview, explicit calculate/recalculate, validation and local save/reopen with clear source/derived ownership.
6. Validate against a real user-provided drawing, including parameter variations and comparison of expected dimensions. Add regression tests. Split PRs as needed.

Acceptance: user can enter all required parameters directly in the app, obtain one unified flat pattern, change individual bend parameters, recalculate and compare against the drawing. Unsupported geometry must be clearly rejected. Real drawing dimensions and corner conventions have not yet been supplied; do not invent them. Use explicitly synthetic fixtures until supplied. General multi-bend flanges, arbitrary base shapes, full 3D, and process simulation remain deferred. After this milestone resume mobile editor enhancements and cutting-only DXF, with external CAD/CAM verification.
