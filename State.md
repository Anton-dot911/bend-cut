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

## 2. Repository state verified on 2026-12-22

- PRs #1–#23 are merged into `main`.
- PR #23 added the initial geometry-model specification.
- Current implementation increment is proposed separately as PR #24; changes are not part of `main` until merged.
- `main` tree at the start of this increment: `85a1a1fce0710ee8f896f29d5780ff621b6bc23d`.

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

- Canonical 2D geometry engine.
- Exact coordinate construction of a complete flat pattern.
- Automatic production-ready flat-pattern drawing.
- Mobile drawing editor.
- Numeric geometry editing.
- Drawing dimensions and bend annotations.
- DXF import/export.
- Cutting-contour validation.
- Finished/bent-part drawing.
- 3D modeling or assembly.

The current multi-bend SVG schematic is illustrative. The calculator computes developed lengths; it does not yet create a complete geometric drawing.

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

**Phase 7 — Geometry Engine.** PR #23 is merged. The V1 specification was corrected and the first framework-independent geometry core is implemented in PR #24.

V1 creates a straight, collinear developed reference path with semantic bend-allowance zones and bend stations. It does not create a cutting contour or complete manufacturing drawing.

### V1 design decisions

- X right, Y up; millimetres only.
- Developed coordinates lie on Y=0 from X=0 to total flat length.
- Each bend allowance occupies an explicit interval; its midpoint is the semantic bend station.
- Bend direction is up/down/unspecified metadata and does not rotate the flattened path.
- V1 path is open. No sheet width means no fabricated full-width bend lines or closed cutting perimeter.
- BA is already included in developed length; do not draw the formed bend arc in the flat developed path.
- Geometry V1 retains its normalized calculation source arrays. Process-profile fingerprinting and stale-state evaluation are deferred.

### First implementation increment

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
- Existing bend calculation formulas and UI are unchanged.
- Tests have not been executed in the current environment.
- Vercel preview reported an error after PR creation; its detailed build log has not yet been retrieved. Do not merge until the deployment/check result is understood.

## 8. Subsequent roadmap

1. Geometry Engine and deterministic coordinate generation.
2. Automatic flat-pattern drawing.
3. Mobile editor for reviewing and adjusting the drawing.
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
