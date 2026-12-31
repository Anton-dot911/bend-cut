# Bend-Cut — Product and Implementation Plan

**Planning baseline:** 2026-12-31  
**Last implementation update:** 2026-12-31  
**Repository:** `Anton-dot911/bend-cut`

## 1. Product goal
Build a mobile-first 2D sheet-metal workflow:

`Part geometry → Flat pattern → Technical drawing → Cutting DXF → AutoCAD / CAM`

The user must be able to work on iPhone/tablet, save locally, and continue on desktop. Manufacturing correctness and deterministic nominal geometry take priority. A full technological bend-operation model is deferred.

## 2. Fundamental invariant: nominal geometry
All drawings and DXF files produced by Bend-Cut represent and preserve the nominal geometry of the part and its exact specified dimensions.

- The application's geometry is the designed part geometry, not the cutting-tool centerline.
- The current application does not generate CNC/laser/plasma cutting toolpaths and does not apply kerf compensation or contour offsets.
- Future DXF export must be 1:1 nominal geometry in millimetres, without kerf compensation.
- Toolpath generation, cutting-side selection, lead-in/lead-out, and kerf compensation are separate future CAM-stage concerns.
- When external CAM applies kerf compensation, the nominal DXF must remain uncompensated to avoid double compensation.
- Any future compensated output must be explicitly distinguished from nominal drawings and source geometry.

## 3. Implemented foundations
- BA, OSSB, BD, multi-bend flat-pattern length, and measured K-factor calibration.
- Local process profiles and punch/die catalogs with JSON backup/restore.
- Offline-capable React/Vite PWA with IndexedDB.
- Geometry Engine V1/V2: developed reference path, bend stations, validated polygon contours, topology checks, and polygon cutting paths.
- Drawing Document V1: polygon contour set, cutting payload, explicit drawing-only bend lines, dimensions, and notes.
- Drawing Document V2: exact circular through-holes as center/radius source entities; validates against outer contour, polygon openings, and other circles.
- Cutting Geometry V2: exact `CUT_CIRCLES` layer alongside polygon `CUT_OUTER` and `CUT_INNER`.
- Local IndexedDB repository supporting V1/V2/V3 records with clone isolation and no silent migration.
- Saved-document list/open/delete and SVG preview of polygon contours and exact circular holes.
- Rectangular blank conversion and tangent-to-tangent calculator-to-document workflow.
- Analytic circle/arc foundation and display-only arc sampling.
- Analytic contour segment contract and runtime primitives for connected line/arc contours, exact endpoints, directional sweep, pairwise intersections, connectivity, and self-intersection validation.
- PR #46 merged: analytic point-in-contour classification and cross-contour containment/nesting validation, including rejection of boundary contact/crossing and touching, overlapping, or nested inner openings.
- PR #52 merged: versioned Analytic Cutting Geometry V1 builder and strict source-correspondence validator preserving exact LINE/ARC/CIRCLE records.
- PR #53 merged: DrawingDocument V3 with exact analytic contours, native circular-hole records, analytic topology and clearance validation.
- PR #56 merged: read-only V3 derived-geometry status detection (`VALID` / `STALE` / `INVALID`) using deterministic source projection comparison.
- PR #57 merged: stale V3 records remain readable and are visibly identified; repository writes remain strict and require valid derived geometry.
- PR #58 merged: immutable validated analytic contour segment replacement with complete contour-set and cross-contour topology checks.
- PR #59 merged: document-level V3 edit/recompute workflow; edits become `STALE`, explicit recompute rebuilds validated nominal cutting geometry, and neither domain operation persists.
- PR #60 merged: saved-document V3 contour editor UI with contour/segment selection, numeric LINE/ARC editing, validated candidate application, explicit recompute, and VALID-only save.

## 4. Canonical document contract
`DrawingDocument` is the shared data boundary for editor, preview, persistence, and export.
- V1 `contourSet`: polygon outer boundary and polygon inner openings.
- V2 adds `circularHoles` as exact center/radius source entities.
- V3 adds `analyticContourSet` with exact LINE/ARC segments and keeps circular holes as exact center/radius entities; it does not synthesize polygon approximations.
- V1 cutting payload: `CUT_OUTER`, `CUT_INNER`.
- V2 adds exact `CUT_CIRCLES`; circles are not converted into polygon vertices.
- V3 carries validated analytic cutting geometry with exact LINE/ARC/CIRCLE source records and strict source correspondence.
- V3 derived geometry status is computed read-only: `VALID` when the stored cutting projection exactly matches the current source, `STALE` when it differs, and `INVALID` when source/document geometry cannot be validated. No stored geometry is automatically repaired or regenerated.
- `drawingEntities`: explicit bend lines, dimensions, and notes, always separate from cutting geometry.
- All coordinates and offsets are millimetres.
- Geometry stored and displayed as nominal geometry; no kerf/toolpath offset is applied.
- No bend line is inferred from perimeter edges or provisional BA midpoint.
- Unsupported versions and malformed data are rejected; no silent repair or migration.

## 5. Implementation roadmap

The approved perimeter-flange milestone below takes priority over remaining generic editor work and DXF serialization.
### Phase A — Canonical geometry and drawing document
- [x] Audit existing contour, cutting, and part-drawing modules.
- [x] Introduce canonical V1 document and validation boundary.
- [x] Add local persistence with validation and schema-version rejection.
- [x] Convert rectangular blank output into canonical drawing documents with rectangular inner openings.
- [x] Connect tangent-to-tangent calculator state to deterministic rectangular blank generation and canonical document persistence.
- [x] Add saved-document list/open workflow with preview and delete.
- [x] Add exact circular-hole entities to versioned DrawingDocument V2, persistence, preview, and cutting geometry.

### Phase B — Flat-pattern geometry
- [x] Map tangent-to-tangent calculation results to a constant-width rectangular blank with explicit square ends.
- [x] Implement exact circle/arc primitives and exact circular-hole validation.
- [x] Define the analytic contour segment contract, versioning, topology requirements, and test matrix.
- [x] Implement connected line/arc contour types, exact endpoint derivation and pairwise intersection predicates.
- [x] Implement per-contour connectivity and self-intersection validation.
- [x] Implement cross-contour containment and nesting validation with curved boundaries using analytic line/arc ray crossings and exact inter-contour intersection predicates.
- [x] Define the versioned analytic cutting-geometry contract, source correspondence rules, nominal-geometry semantics, DXF mapping requirements, and test matrix.
- [x] Implement versioned analytic cutting geometry builder and strict source-correspondence validator for exact line/arc/circle records.
- [x] Add DrawingDocument V3 with analytic LINE/ARC contours, exact circular holes, analytic topology and circle-clearance validation.
- [x] Add representative geometry regression tests that preserve exact rounded contours, obround openings, and native circular-hole parameters.
- [x] Extend IndexedDB repository and saved-document preview for V3 without rewriting V1/V2 records.
- [x] Integrate analytic contours into DrawingDocument V3 and IndexedDB without rewriting V1/V2 records.
- [x] Add read-only V3 stale-derived-geometry detection with explicit `VALID` / `STALE` / `INVALID` status; compare stored cutting geometry against a deterministic projection of current source geometry, without automatic repair or persistence changes.
- [x] Allow safe reading of stale V3 records and display their derived-geometry status in the saved-document list; keep writes strict and perform no automatic repair (PR #57).
- [x] Add a validated immutable domain primitive for replacing one analytic contour's ordered segments; validate full contour-set structure and cross-contour topology before returning a candidate (PR #58).
- [x] Add document-level V3 contour editing that retains the old cutting projection and exposes the candidate as `STALE` until an explicit recompute; recompute rebuilds and validates the nominal cutting projection without persisting it (PR #59).
- [x] Add UI-driven V3 contour/segment selection and numeric LINE/ARC parameter editing with validated candidate application, explicit recompute, and VALID-only save (PR #60).
- [x] Add a synthetic production-style rounded mounting-plate fixture: 100 × 60 mm nominal outline, four R5 corners, one obround opening, and two exact Ø6 holes.
- [ ] Expand the fixture matrix with additional real-part cases, boundary clearances, and explicitly approved manufacturing tolerances.

### Phase C — 2D drawing editor
- [x] Add saved-document polygon and circular-hole preview.
- [ ] Mobile pan, zoom, graphical point/handle selection, and inspection.
- [ ] Numeric coordinate/dimension editing.
- [ ] Drawing dimensions, notes, and explicitly entered bend lines.
- [ ] Undo/redo and local save/reopen.
- [ ] Keep generated geometry distinct from manual overrides.
- [x] Provide domain-level V3 source edit and explicit recompute operations (PR #59).
- [x] Integrate V3 edit/recompute into saved-document UI with numeric segment editing and strict VALID-only save (PR #60).

### Phase D — Cutting DXF
- [ ] Choose a DXF version based on compatibility testing.
- [ ] Export nominal geometry 1:1 in millimetres, without kerf compensation or toolpath offsets.
- [ ] Export only validated nominal outer/inner contours and exact circles/cutouts.
- [ ] Preserve circles as native DXF CIRCLE entities; never approximate for manufacturing.
- [ ] Exclude all bend/dimension/text/annotation/construction entities.
- [ ] Validate nominal dimensions in AutoCAD/CAM.
- [ ] Document that CAM/toolpath software is responsible for any kerf compensation unless a separate, explicit Bend-Cut toolpath feature is introduced.

### Phase E — Finished-part drawing
- Generate a formed-part technical view after flat-pattern and drawing foundations are reliable.

## 6. Engineering constraints
1. Deterministic calculation logic is the numerical source of truth.
2. Never invent or silently insert production parameters.
3. Preserve explicit units and dimension conventions.
4. All drawings and DXF outputs preserve nominal geometry and exact specified dimensions.
5. Keep nominal geometry independent of UI rendering, CAM toolpaths, and DXF serialization.
6. Do not apply kerf compensation or toolpath offsets in the current application.
7. Preserve existing IndexedDB records and process-profile behavior.
8. No cloud sync or backup claims.
9. Deliver small, reviewable PRs; repository owner reviews and merges manually.

## 7. Deferred scope
- CNC/laser/plasma toolpath generation, kerf compensation, lead-in/lead-out, and nesting optimization.
- Full press-brake operation model, process association, bend sequencing, collision analysis, and tooling simulation.
- General-purpose CAD replacement, 3D assembly, CNC G-code.
- AI-generated engineering values and unreviewed process-profile changes.

## 8. Definition of done
- Supported geometry and assumptions documented.
- Deterministic, independently tested geometry.
- Nominal drawing geometry and drawing-only entities structurally separated from cutting geometry.
- Existing local data remains compatible.
- Invalid data is explicit; no silent repair.
- Relevant tests/build are run and reported accurately.
- DXF is not called manufacturing-ready before external AutoCAD/CAM validation.
- Changes are proposed through PR; never merge without explicit approval.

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
