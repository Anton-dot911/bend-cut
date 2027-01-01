# Bend-Cut — Project State / Handoff

**Last updated:** 2027-01-01  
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
- DXF export must contain nominal 1:1 geometry in millimetres, with no kerf compensation.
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
PR #74 is merged (verified merge commit `c8c08cb819975468cd8ad6b967a61231ff5d86e9`). Vercel commit status reports success; no GitHub Actions runs were returned for the PR head. This does not establish real-device or CAD/CAM acceptance. PR #60 is complete; its V3 contour editor UI is part of `main`. The canonical drawing-document layer supports three explicit schema versions:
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
- Perimeter DXF export is implemented (PR #71). Output must preserve nominal dimensions and native LINE/ARC/CIRCLE entities, without kerf compensation.

## 6. Not implemented
- Graphical point/handle manipulation, undo/redo, and broader mobile editor interactions. PR #60 adds numeric V3 segment editing and explicit recompute/save controls; stale records remain readable and visibly flagged, and no automatic repair is performed.
- Broader representative production engineering test cases covering multiple real-part profiles, varied holes/cutouts/radii, and manufacturing clearance boundary conditions. The current rounded-plate fixture is synthetic and does not replace validation against an actual production drawing.
- General production flat-pattern geometry beyond supported rectangular-base stepped bands and explicit trims.
- Full mobile 2D editor: pan/zoom, selection, numeric editing, dimensions, notes, explicit bend lines, undo/redo.
- External AutoCAD/CAM validation of the implemented nominal DXF.
- Cutting toolpath generation and kerf compensation.
- Complete visibility-classified, dimensioned finished-part drawing; physical sections and wireframe views are implemented.
- Full press-brake process planning, bend sequencing, collision analysis, tooling simulation, CNC G-code.
- Cloud sync and drawing-document backup/export.

## 7. Next development sequence
1. Expand representative geometry tests using actual, approved part dimensions and documented clearance/tolerance assumptions. The current synthetic rounded-plate fixture is only a baseline regression case.
2. Add mobile viewport pan/zoom and graphical selection/inspection while preserving exact source geometry; keep SVG tessellation strictly display-only.
3. Add graphical point/handle manipulation and undo/redo with immutable edit candidates, explicit recompute, and VALID-only persistence.
4. Verify the implemented nominal cutting-only DXF serialization and address failures found during acceptance.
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

## Perimeter workflow — implementation through PR #74

- PR #62–#65: perimeter source contract, independent multi-bend chains, tangent normalization with explicit endpoint references.
- PR #66 reverted #65 accidentally; PR #68 restored it. PR #67 added stepped flat bands and explicit corner trims.
- PR #69: mobile manual perimeter input and live flat preview.
- PR #70: circular holes and rounded rectangular openings in developed XY, with validated analytic V3 projection.
- PR #71: separate flat bending SVG and nominal cutting DXF (provisional R2000, native LINE/ARC/CIRCLE, mm, no drawing-only entities).
- PR #72: versioned named source drafts, save/copy/reopen/delete in a separate IndexedDB store.
- PR #73: physical formed central sections XZ/YZ, actual R and R+t; K affects development only.
- PR #74: three formed orthographic wireframe views, including cutouts lying completely on one planar patch.

The perimeter workflow is implemented for the stated supported cases, not yet accepted for production. Generated bending axes remain separate derived drawing metadata; the parametric project is the editable source of truth. Full visibility-classified dimensioned formed drawings, features crossing bend zones, automatic formed-coordinate preservation of cutouts after parameter changes, general reliefs, forming feasibility and external CAD/CAM validation remain outstanding.

**Current priority:** practical acceptance, not expansion of features. See [Дно reference acceptance](./docs/dno-acceptance.md). The partial A-A check has an independently calculated expected original flat X of 1031.349114556 mm (drawing: 1031.35 mm) and modified X of 1033.089380099 mm, assuming the stated outside-sharp references. The complete part is not yet reproduced.
