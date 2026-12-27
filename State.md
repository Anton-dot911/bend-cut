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

- PRs #1–#26 are merged into `main`.
- PR #23 added the canonical geometry-model specification.
- PR #24 implemented the framework-independent Geometry Core V1.
- PR #25 integrated the developed reference path into the tangent-to-tangent calculator.
- PR #26 added `FlatPatternBlank`, a validated rectangular outer contour with explicit width and square ends.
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
- Physical bend-axis/marking lines and production drawing annotations; PR #27 models BA zones only.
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

**Phase 8 — Complete flat-pattern drawing.** PRs #25 and #26 are merged. PR #26 adds a rectangular blank boundary; PR #27 adds a layered drawing-data model.

V1 creates a straight, collinear developed reference path, a rectangular blank contour, and a layered drawing-data model. It does not create a complete manufacturing drawing.

### V1 design decisions

- X right, Y up; millimetres only.
- Developed coordinates lie on Y=0 from X=0 to total flat length.
- Each bend allowance occupies an explicit interval; its midpoint is the semantic bend station.
- Bend direction is up/down/unspecified metadata and does not rotate the flattened path.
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

## 11. PR #27 — layered drawing model (in progress)

- Branch: `feat/flat-pattern-drawing-model`.
- Adds `FlatPatternDrawing` in `src/geometry/drawing.ts`.
- `CUT_OUTER` contains the four rectangular boundary edges copied from the validated blank.
- `BEND_ZONE` contains each BA interval projected across the blank width, with bend angle/direction metadata. These regions are not physical bend-axis lines or cutting entities.
- Validation checks layer semantics, source IDs, widths, entity IDs, bend-zone correspondence, and outer-edge correspondence.
- Focused unit tests are added; CI/Vercel checks are pending.
