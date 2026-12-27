# Bend-Cut — Project State / Handoff

**Last updated:** 2026-12-27  
**Repository:** `Anton-dot911/bend-cut`  
**Default branch:** `main`  
**Production URL:** https://bend-cut.vercel.app/

## 1. Product purpose

Bend-Cut is a mobile engineering assistant for sheet-metal work. Its primary purpose is to calculate parameters needed to develop parts, generate accurate flat-pattern geometry, create finished drawings, and export cutting DXF. The main workflow is mobile-first: work on iPhone/tablet, save locally, and continue later on a desktop workstation.

Bend-Cut is not a general-purpose CAD system. Manufacturing correctness takes priority over UI breadth.

## 2. Verified repository state

- PRs #1–#34 are merged into `main`.
- PR #34 documentation handoff update merged as commit `ed758e597af0a24c42903ea92a796d8a137ae69e`; Vercel combined status: `success`.
- PR #33 title: `fix(geometry): harden runtime validation for malformed geometry`.
- PR #33 merge commit: `2c2049d120e94334c4f72e7fb3af8d99ff4444b0`.
- Vercel combined status on the PR #33 merge commit: `success`.
- The Vercel deployment comment on the PR head also reported Ready. The merge-commit combined status is the verified status recorded above.

### PR #33 changes

- Hardened polygon contour and part contour-set validators against null/malformed objects, missing vertex arrays, and invalid coordinate objects.
- Hardened cutting geometry validation for malformed layer containers and paths.
- Hardened canonical part drawing validation before topology and source-correspondence operations.
- Validators return structured errors for malformed runtime data; builders remain strict and throw for invalid composition inputs.
- Added regression tests and updated geometry documentation, README, Plan, and State.
- No geometry is inferred, normalized, or silently repaired.
- This is defensive runtime validation, not manufacturing-feasibility validation or DXF readiness.

## 3. Implemented capabilities

### Calculation and process workflow

- Single-bend BA, OSSB, and BD.
- Multi-bend flat-pattern length using tangent-to-tangent or outside-dimension conventions.
- Effective K-factor calculation from measured test-bend data.
- Local process profiles with explicit selection and calibration confirmation.
- Local punch/die catalogs and versioned JSON backup/restore.

### PWA and offline

- Mobile-first React/Vite PWA with IndexedDB and service-worker asset caching.
- User verified the installed iPhone PWA works in airplane mode for calculations and local process-profile access/create/save.
- Cross-browser/device and service-worker update behavior remain unverified.

### Geometry

- Geometry Core V1: deterministic developed reference path and semantic bend stations.
- Rectangular blank boundary with explicit width and square ends.
- Layered drawing data: `CUT_OUTER`, `BEND_ZONE`, and provisional `BEND_AXIS`.
- Geometry Engine V2 polygon contours: one outer contour and zero or more inner contours, straight edges, implicit closure, mm coordinates.
- Cutting-only geometry with `CUT_OUTER` and `CUT_INNER` paths.
- Canonical `PartDrawing` composition with explicitly supplied bend axes and provenance.
- Source identity, topology checks, deep-copy isolation, and defensive runtime validation.

## 4. Not implemented / do not claim

- Full production-ready flat-pattern drawing.
- Validated bend-to-contour/process association semantics.
- Complete bend-zone/axis generation from a real production process.
- Dimensions and drawing annotations as canonical entities.
- Mobile drawing editor.
- DXF import/export and AutoCAD/CAM validation.
- Finished/bent-part drawing.
- Manufacturing feasibility, relief generation, kerf compensation, springback compensation, bend sequencing, collision analysis, or CNC toolpaths.

The current geometry models are data foundations. Polygon topology validation does not establish manufacturing feasibility. The midpoint bend-axis convention remains provisional and must not be treated as a tooling-calibrated coordinate.

## 5. Engineering conventions

- Bend angle is material rotation through the bend, not final included angle.
- `BA = angleRad × (insideRadius + K × thickness)`.
- `OSSB = (insideRadius + thickness) × tan(angleRad / 2)`.
- Symmetric `BD = 2 × OSSB - BA`.
- Tangent-to-tangent flat length = straight tangent segments + bend allowances.
- Outside-dimension flat length = outside leg dimensions to theoretical sharp intersections − bend deductions.
- Never mix the two dimension conventions.
- Material grade, thickness, tooling, die opening, forming method, machine, and process conditions affect actual bend behavior.
- A mathematically valid result is not proof of production accuracy.

## 6. Data and storage

- Process profiles and tooling catalogs are stored locally in the browser/device.
- No cloud synchronization is implemented.
- PWA asset caching does not back up IndexedDB.
- Browser storage may be cleared or evicted; retain exported JSON backups separately.
- Do not silently rewrite profile IDs, tooling references, geometry, or process settings.

## 7. Next development priority

**Define explicit bend-feature association semantics before building the editor or DXF exporter.**

The current `PartDrawing` accepts explicit bend-axis features, but it does not define a robust association between a bend and the relevant part geometry/process operation. Design this before deriving or editing bend lines.

The design must decide:
- Whether a bend references a contour edge, edge pair, face/region, or forming operation.
- How its axis is expressed in part coordinates.
- How angle, direction, radius, allowance, provenance, and source IDs are represented without conflicting sources of truth.
- How stale or invalid associations are detected when contours change.
- Which values are manual, calculated, assumed, or calibrated.

Do not infer bend axes from perimeter geometry. Keep bend features separate from cutting vectors. Reject ambiguous/stale associations rather than silently moving geometry.

Recommended next work item: a focused specification PR for bend-feature association and validation rules. No UI/DXF in that increment.

## 8. DXF invariant

Cutting DXF must contain only validated cutting vectors: outer contours, inner contours, and holes. Never include bend axes/zones, dimensions, text, annotations, or construction geometry. DXF is not CNC G-code; CAM handles toolpaths, kerf compensation, lead-ins, nesting, and machine-specific output.

## 9. Working rules

- Continue from actual `main`; re-check PR and commit state before work.
- Keep changes small, coherent, and testable.
- Preserve deterministic calculations and existing IndexedDB formats.
- Do not introduce AI-generated engineering numbers.
- Keep mobile review/approval steps short.
- Use feature branches and PRs.
- User reviews and merges PRs manually. Never merge without explicit approval.
- Do not claim tests/builds/deployments passed unless verified.
- Do not set up recurring monitoring unless explicitly requested.


## 10. Bend-feature association specification — proposed

A design-only specification is being added at `docs/bend-feature-association.md`. It proposes:
- A first-class bend operation distinct from its rendered `BEND_AXIS` line.
- Explicit finite axis coordinates in the part's local mm coordinate frame.
- Association to a contour-set ID plus a deterministic fingerprint of the exact geometry revision.
- Explicit provenance/status for bend parameters and process/calibration references.
- Stale-state detection after geometry or relevant process changes; no silent recalculation or axis movement.
- Deferral of edge-index references until stable polygon edge IDs exist.

This is not implemented runtime behavior. The current `PartDrawing` still stores explicit bend-axis features only; it does not yet enforce this proposed association/fingerprint model.

