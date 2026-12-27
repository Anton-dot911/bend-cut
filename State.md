# Bend-Cut — Project State / Handoff

**Last updated:** 2026-12-27  
**Repository:** `Anton-dot911/bend-cut`  
**Default branch:** `main`  
**Production URL:** https://bend-cut.vercel.app/

## 1. Product purpose — authoritative direction

Bend-Cut is a mobile engineering assistant. Its primary purpose is:

1. Calculate the parameters needed to develop sheet-metal parts.
2. Generate accurate flat-pattern geometry from those calculated values.
3. Create finished flat-pattern drawings with dimensions and bend information.
4. Export drawings as DXF for continuation in AutoCAD and CAM workflows.

The main scenario is to work on an iPhone/tablet while travelling, save the work locally, and continue it later at home or in the office.

Bend-Cut is not intended to become a general-purpose CAD system. Keep the focus on calculation, flat-pattern geometry, drawing generation, and DXF export.

## 2. Repository state verified on 2026-12-27

- PRs #1–#27 are merged into `main`.
- PR #23 added the canonical geometry-model specification.
- PR #24 implemented the framework-independent Geometry Core V1.
- PR #25 integrated the developed reference path into the tangent-to-tangent calculator.
- PR #26 added `FlatPatternBlank`, a validated rectangular outer contour with explicit width and square ends.
- PR #27 added the layered `FlatPatternDrawing` model with `CUT_OUTER` and `BEND_ZONE`.
- PR #24 merge commit: `fca7d3615b90b4466dcefe44af9a7fe39140b9cc`.
- Vercel status for the merge commit was verified as `success`.

## 3. Implemented functionality

### Calculation core

- Single-bend bend allowance (BA).
- Outside setback (OSSB).
- Symmetric bend deduction (BD).
- Multi-bend flat-pattern length from tangent-to-tangent straight segments.
- Multi-bend flat-pattern length from outside leg dimensions to theoretical sharp intersections.
- Effective K-factor calculation from measured test-bend data.
- Explicit dimension conventions, validation, and documented limitations.

### Application UI

- Mobile-responsive single-bend calculator.
- Process-profile list/create/edit/delete and explicit selection.
- Manual calculator mode.
- Selected profile loads thickness, inside radius, and K-factor.
- Multi-bend flat-pattern calculation UI.
- Intermediate BA/BD values, final developed length, and illustrative sequence schematic.
- K-factor calibration UI with explicit confirmation before profile update.
- Process-profile JSON export/import.

### Process profiles and tooling

- Process profiles stored locally in IndexedDB.
- Separate local IndexedDB catalog for punches and dies.
- Mobile tooling catalog management.
- Tooling selection in process-profile forms, with manual ID fallback.
- Versioned JSON export/import for process profiles and tooling.
- Detection of missing and wrong-kind tooling references.
- Existing IDs are preserved; catalog geometry remains descriptive and does not affect calculations.

### PWA and offline

- PWA manifest, icon, and production service worker.
- Build-specific precache of production assets.
- User tested the installed PWA on iPhone: it launches in airplane mode, calculations work, saved profiles are accessible, and new profiles can be created and saved offline.
- Service-worker update behavior and cross-browser/device coverage remain unverified.

## 4. What is not implemented

Do not treat any of the following as existing functionality:

- Complete closed cutting geometry with sheet width, end conditions, holes, and reliefs.
- Complete production drawing annotations and dimensioning. PR #28 adds an assumed bend-axis layer at the midpoint of each BA zone; it is provisional and not tooling-calibrated.
- Automatic production-ready flat-pattern drawing.
- Mobile drawing editor.
- Numeric geometry editing.
- Drawing dimensions and bend annotations.
- DXF import/export.
- Cutting-contour validation.
- Finished/bent-part drawing.
- 3D modeling or assembly.

The tangent-mode calculator now feeds the canonical Geometry Core and can display an open developed reference path. The existing formed-profile SVG remains illustrative. Neither is a complete cutting drawing or manufacturing-ready geometry.

## 5. Engineering conventions and limitations

- Bend angle is the material rotation angle through the bend, not the final included angle.
- `BA = angleRad × (insideRadius + K × thickness)`.
- `OSSB = (insideRadius + thickness) × tan(angleRad / 2)`.
- Symmetric `BD = 2 × OSSB - BA`.
- Tangent-to-tangent flat length = sum of straight tangent segments + sum of BA.
- Outside-dimension flat length = sum of outside leg dimensions to theoretical sharp intersections − sum of BD.
- Number of straight segments/legs = number of bends + one.
- Never mix the two dimension conventions.
- Actual bend behavior depends on material/grade, thickness, tooling, die opening, forming method, machine, and process conditions.
- A calibrated effective K-factor applies to the tested process context; it is not a universal material constant.
- The current linear-chain model does not include reliefs, trim allowances, springback compensation, collisions, bend sequencing, or manufacturing tolerances.
- A mathematically valid calculation is not proof of production accuracy.

## 6. Storage and data safety

- Process profiles and tooling catalog are stored locally in the current browser/device.
- There is no cloud synchronization.
- PWA asset caching does not back up IndexedDB.
- Browser storage may be cleared or evicted.
- Keep exported JSON backups outside browser storage.
- Do not silently rewrite profile IDs, tooling references, geometry, or process settings.

## 7. Next development priority

**Phase 8 — Complete flat-pattern drawing.** PRs #25–#27 are merged. PR #26 adds a rectangular blank boundary; PR #27 adds layered drawing data; PR #28 adds assumed bend-axis lines.

V1 creates a straight, collinear developed reference path, a rectangular blank contour, and a layered drawing-data model. It does not create a complete manufacturing drawing.

### V1 design decisions

- X right, Y up; millimetres only.
- Developed coordinates lie on Y=0 from X=0 to total flat length.
- Each bend allowance occupies an explicit interval; its midpoint is the semantic bend station and, under the current provisional assumption, the `BEND_AXIS` coordinate.
- Bend direction is up/down/unspecified metadata and does not rotate the flattened path.
- The assumed physical bend axis is a separate `BEND_AXIS` line spanning the blank width at the BA-zone midpoint. This convention is explicit and may be replaced by a process-specific offset later.
- V1 path is open. No sheet width means no fabricated full-width bend lines or closed cutting perimeter.
- BA is already included in developed length; do not draw the formed bend arc in the flat developed path.
- Geometry V1 retains its normalized calculation source arrays. Process-profile fingerprinting and stale-state evaluation are deferred.

### Geometry Core V1 implementation (PR #24 — merged)

1. Add framework-independent geometry types for points, line segments, developed paths, bend stations, provenance, and validation results.
2. Implement finite-coordinate, positive-length, ID uniqueness, path continuity, and topology validation.
3. Implement deterministic collinear developed-path generation from straight lengths and already-calculated bend allowances.
4. Add reference tests from `docs/geometry-model.md`.
5. Keep the module independent of React, SVG, and DXF.
6. Do not create cutting contours or full-width bend lines until width and end conditions are modeled.

The specification is the design baseline for implementation. Do not start a general-purpose CAD editor.

### PR #24 implementation snapshot

- Added pure TypeScript types, deterministic developed-path generation, and structural validation under `src/geometry/`.
- Added Vitest cases for straight parts, one/multiple bends, metadata-only direction, invalid inputs, deterministic output, continuity, and duplicate IDs.
- Existing bend calculation formulas and UI were unchanged in PR #24.
- The TypeScript build error found in Vercel was fixed by explicitly typing `bendStations` as `BendStation[]`.
- PR #24 merged; Vercel status for the merge commit is `success`.
- Do not claim the full test suite passed unless separately verified.

## 8. Subsequent roadmap

1. Define and validate physical bend-axis/marking-line convention for the supported forming process.
2. Add dimensions and annotations as independent drawing entities.
3. Mobile editor for reviewing and adjusting supported drawing entities.
4. DXF export with explicit layers and millimetre units.
5. AutoCAD compatibility and geometry validation.
6. Finished-part drawing and broader geometry only after the flat-pattern workflow is reliable.
7. 3D visualization/assembly is a future possibility, not current scope.

Intended DXF outputs:

- Finished Part drawing.
- Bending Drawing (flat pattern with bend lines and dimensions).
- Cutting Profile (validated cutting contours only).

DXF is not CNC G-code. CAM software handles toolpaths, kerf compensation, lead-ins, nesting, and machine-specific output.

## 9. Working rules for the next chat

- Continue from the actual `main` branch; re-check PR status before starting.
- Read `README.md`, `Plan.md`, and this `State.md` first.
- Keep changes small, coherent, and testable.
- Preserve the deterministic calculation core and existing IndexedDB data formats.
- Do not introduce AI-generated engineering numbers.
- User primarily works from an iPhone; keep review and approval steps short.
- Use a feature branch and PR for each coherent increment.
- User reviews and merges PRs manually. **Never merge without explicit approval.**
- Do not set up automated monitoring or recurring notifications unless explicitly requested.
- Do not claim tests, builds, or deployment checks passed unless verified.


## 10. PR #25 and current increment (2026-12-27)

- PR #25 merged; merge commit: `120ea1d4c651233c2a406221b43e3e97a8a3a951`.
- Calculator tangent mode now displays the open developed reference path from Geometry Core. Outside-dimension coordinate mapping remains deferred.
- PR #26 (`feat/rectangular-blank-contour`) introduces `FlatPatternBlank` as a separate model, generated from a valid developed geometry and an explicit width.
- V1 boundary is a four-edge rectangle with square ends. The contour is validated independently and is not mixed with bend metadata.
- No holes, reliefs, corner treatments, trim allowances, or full-width bend lines are inferred.
- PR #26 merged on 2026-12-27; merge commit `67efb686adff9a3bff69fd912b463b65f24ef9c8`; Vercel status `success`.

## 11. PR #27 — layered drawing model (merged)

- Branch: `feat/flat-pattern-drawing-model`.
- Adds `FlatPatternDrawing` in `src/geometry/drawing.ts`.
- `CUT_OUTER` contains the four rectangular boundary edges copied from the validated blank.
- `BEND_ZONE` contains each BA interval projected across the blank width, with bend angle/direction metadata. These regions are not physical bend-axis lines or cutting entities.
- Validation checks layer semantics, source IDs, widths, entity IDs, bend-zone correspondence, and outer-edge correspondence.
- Focused unit tests cover layer separation and source correspondence.


## 12. PR #27 merge and PR #28 — assumed bend axes

- PR #27 merged on 2026-12-27; merge commit: `adc2579d51e543b2e18cae08438d7b04c5523e22`; Vercel status: `success`.
- PR #28 branch: `feat/physical-bend-axis-lines`.
- Adds `BEND_AXIS` as a separate drawing layer. Each line spans the declared blank width and is positioned at the midpoint of the corresponding BA interval.
- The position convention is explicitly stored as `bend-zone-midpoint-assumption`; this is a provisional interpretation of the dashed line in the supplied drawing, not a verified press-brake/tooling coordinate.
- Bend angle and direction are carried as metadata. Radius is not added because the current geometry source does not provide a per-bend inside-radius value.
- Cutting geometry remains isolated: future DXF export is exclusively for cutting vectors (outer/inner contours and holes), never bend axes/zones, dimensions, or annotations.
- The supplied “Дно” drawing is a reference for future geometry validation. The current linear-chain/rectangular-blank model cannot yet reproduce its stepped perimeter, window, holes, and multiple edge bends.


## 13. Geometry Engine V2 — current unmerged work

**Branch:** `feat/general-contour-model-v2`  
**Status:** PR preparation in progress; not merged and not deployed/verified.

Implemented on the feature branch:

- `src/geometry/contours.ts`: `PolygonContour` and `PartContourSet` types plus polygon and part-level validators.
- Ordered 2D vertices in mm; closing edge is implicit and the first vertex must not be repeated.
- One outer ring and zero or more inner rings. Both winding directions are accepted and preserved.
- Validation for finite coordinates, minimum vertices, zero-length edges, non-zero area, self-intersections, unique IDs, strict containment of holes, and hole-hole intersection/overlap/touch/containment.
- Focused tests in `src/geometry/contours.test.ts`.
- Design note: `docs/contour-model.md`.
- Exported through `src/geometry/index.ts`.

Important limitations: this is not connected to `FlatPatternBlank` or `CUT_OUTER`; it supports straight polygon edges only, one outer contour, and no arcs, bend associations, reliefs, drawing editor, or DXF. It validates polygon topology, not manufacturing feasibility. The supplied “Дно” reference has not been digitized or reconstructed.

Checks have not yet been run in this environment. Do not mark tests/build/Vercel as successful until the PR head checks are inspected. User reviews and merges manually.


## 14. PR #29 — Geometry Engine V2 polygon contours (merged)

- PR #29 merged; merge commit: `59b7e28691af829506e4dbe3ceac577bf6770c47`.
- Vercel status for the merge commit was checked: `success`.
- Added `src/geometry/contours.ts` and focused tests in `src/geometry/contours.test.ts`.
- Model: one outer polygon and zero or more inner polygons; straight edges; implicit closure; mm coordinates; winding and coordinates preserved.
- Validates finite coordinates, edge degeneracy, non-zero area, self-intersections, unique IDs, strict hole containment, and hole-hole overlap/touch/containment.
- Specification: `docs/contour-model.md`.

## 15. PR #30 — cutting vector layers (current unmerged branch)

**Branch:** `feat/contour-cutting-geometry-layers`  
**Status:** implementation in progress; not merged.

- Adds `src/geometry/cutting.ts` with `buildCuttingGeometry` and `validateCuttingGeometry`.
- Creates one `CUT_OUTER` closed vector path and zero or more `CUT_INNER` closed paths from a validated `PartContourSet`.
- Preserves exact coordinates and source contour-set ID; validates source correspondence.
- Cutting model intentionally contains no bend axes/zones, dimensions, text, or annotations.
- Adds focused tests and `docs/cutting-geometry.md`.
- Not yet integrated into `FlatPatternDrawing`; no DXF serialization, arcs, relief generation, kerf compensation, or CNC toolpaths.
- Tests/build and Vercel status for this branch must be checked before PR completion. User reviews and merges manually.


## 16. PR #30 — cutting-only vector geometry (merged)

- PR #30 merged on 2026-12-27; merge commit: `9ff6d5ea5b3c2a36bd2d53d452c2c349a64228eb`.
- Vercel combined status for the merge commit: `success`.
- Added `src/geometry/cutting.ts`: validated contour sets produce one `CUT_OUTER` path and zero or more `CUT_INNER` paths.
- Cutting geometry contains no bend axes/zones, dimensions, annotations, or construction geometry.
- Added tests and `docs/cutting-geometry.md`.
- DXF serialization remains unimplemented.

## 17. PR #31 — canonical part drawing composition (proposed)

**Branch:** `feat/canonical-part-drawing-model`  
**Status:** implementation prepared; PR not yet created.

- Adds `PartDrawing` to compose the cutting layers with independently supplied `BEND_AXIS` features.
- Bend axes carry explicit line coordinates, angle, direction, and provenance (`manual` or `process` with source ID).
- No bend-axis position is inferred from the perimeter, and no cutting layer is generated from bend features.
- Adds focused tests and `docs/part-drawing-model.md`.
- No UI/editor, bend-zone generation, dimensions, annotations, DXF, or tooling calibration in this increment.
- Verification must be performed on the PR head before merge.


## 18. PR #31 — canonical part drawing model (merged)

- PR #31 merged on 2026-12-27; merge commit: `127a83edc2c6929940048ce6c40c0fcf279309c1`.
- Vercel combined status for the merge commit: `success`.
- Added `src/geometry/part-drawing.ts`: canonical composition of cutting-only layers and explicitly supplied bend-axis features.
- Bend-axis coordinates are explicit and include angle, direction, and provenance. They are not inferred from perimeter geometry.
- Added focused tests and `docs/part-drawing-model.md`.
- This remains a data model only: no drawing editor, bend-axis derivation, dimensioning, or DXF serializer.

## 19. PR #32 — part drawing validation hardening (proposed)

**Branch:** `fix/part-drawing-validation`  
**Status:** implementation prepared; PR not yet created.

- Cutting paths are checked for polygon topology even without source models.
- Source cutting-geometry identity is retained and checked.
- Cutting coordinates are deep-copied during composition.
- Malformed layer structures return validation errors.
- Added regression tests for self-intersections, source ID mismatch, mutation isolation, and malformed layers.
- Checks must be inspected on the PR head before merge.


## 20. PR #32 — part drawing validation hardening (merged)

- PR #32 merged on 2026-12-27; merge commit: `d3465757fe12710f810fd0f5b1d8e801ac08eaa8`.
- Vercel combined status for the merge commit: `success`.
- Added source cutting-geometry identity, topology validation for cutting paths, deep-copy isolation, and malformed-layer checks.
- Regression tests cover self-intersections, source identity mismatch, coordinate mutation isolation, and malformed layers.

## 21. PR #33 — geometry runtime validation hardening (in progress)

- Branch: `fix/geometry-runtime-validation`.
- Defensive runtime checks added to polygon contour, part contour-set, cutting geometry, and canonical part drawing validators.
- Malformed containers, vertex arrays, and coordinate objects now return validation errors instead of reaching topology operations.
- Builders remain strict and throw when composition inputs are invalid.
- Regression tests and documentation updates are included.
- PR has not yet been created; CI/build status has not yet been verified.
