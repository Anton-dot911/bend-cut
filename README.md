# Bend-Cut

**Bend-Cut** is a mobile-first engineering assistant for sheet-metal part drawings, flat patterns, and cutting DXF preparation.

The immediate product goal is practical 2D engineering documentation: create and edit part geometry, prepare flat-pattern drawings, add the information needed for bending, and export clean cutting contours for CNC laser/plasma workflows. The app should work on iPhone/tablet, save locally, and allow work to continue later on a desktop.

Bend-Cut is not intended to become a general-purpose CAD replacement.

## Immediate workflow

`Part geometry → Flat-pattern geometry → Technical drawing → Cutting DXF → AutoCAD / CAM`

The first deliverable is a reliable 2D workflow. A full technological bend-operation model, press-brake process planning, bend sequencing, and 3D assembly are deferred.

## Current capabilities

### Calculation core
- Single-bend bend allowance (BA), outside setback (OSSB), and bend deduction (BD).
- Multi-bend flat-pattern length using tangent-to-tangent straight segments.
- Flat-pattern length using outside dimensions to theoretical sharp intersections.
- Effective K-factor calculation from measured test-bend data.
- Explicit calculation conventions, input validation, and documented limitations.

### Geometry core
- Framework-independent TypeScript geometry model for developed reference paths.
- Deterministic developed path from straight tangent lengths and calculated bend allowances.
- Explicit bend-allowance intervals and semantic bend stations.
- Rectangular blank boundary for declared width and square ends.
- Polygon contour model: one outer contour and zero or more inner openings, in millimetres.
- Cutting-only vector model with `CUT_OUTER` and `CUT_INNER` paths.
- Canonical `PartDrawing` composition with independently supplied bend-axis features and provenance.
- Topology validation, source identity, deep-copy isolation, and defensive runtime validation.

The existing bend-axis representation is drawing data only. The provisional BA-zone midpoint convention is not a production-calibrated bend location. It must not be treated as a required full bend-operation model.

### Process profiles and tooling
- Local process profiles with material/grade, thickness, tooling references, forming method, inside radius, K-factor, parameter source, status, and optional calibration record.
- Explicit profile selection and confirmation before applying calibrated values.
- Separate local punch and die catalogs with stable workshop identifiers.
- Versioned JSON export/import with validation and duplicate-ID protection.

Tooling geometry is descriptive only and does not currently affect calculation results.

### Mobile and offline operation
- React/Vite PWA designed for mobile screens.
- Browser-local persistence through IndexedDB.
- Service-worker precaching of production application assets.
- User-verified iPhone scenario: installed PWA launches in airplane mode; calculations and local process profiles remain usable.

Local browser storage is not cloud synchronization or a backup. Exported JSON backups should be stored separately.

## Not implemented yet

- Complete production flat-pattern geometry for general part shapes and edge treatments.
- Full 2D drawing editor with create/edit/select tools and undo/redo.
- Technical drawing dimensions, notes, and bend-line annotations.
- Reliable flat-pattern generation integrated with the polygon contour model.
- Cutting DXF export and validation.
- Finished/bent-part drawing generation.
- AutoCAD/CAM compatibility verification.

The current geometry modules are foundations, not a complete production drawing or manufacturing-ready exporter.

## Drawing outputs

The intended outputs are derived from one canonical part/flat-pattern geometry model:

| Output | Contents |
|---|---|
| Finished-part technical drawing | Formed-part representation and dimensions |
| Flat-pattern / bending drawing | Developed outline, explicitly supplied bend lines, dimensions, and notes |
| Cutting DXF | Cutting contours only: outer contour, inner contours, holes, and cutouts |

### Cutting DXF invariant

Cutting DXF is exclusively for metal cutting. It must contain only validated cutting vectors:
- closed outer contour;
- closed inner contours, holes, and cutouts.

It must not contain bend axes, bend zones, dimensions, text, annotations, centerlines, or construction geometry. Keep drawing layers and cutting geometry strictly separate.

DXF is geometry exchange, not CNC G-code. CAM software remains responsible for toolpaths, kerf compensation, lead-ins, nesting, and machine-specific output. Do not claim compatibility or manufacturing readiness until files are tested in the target AutoCAD/CAM workflow.

## Bend-operation model: deferred

A detailed proposal is retained in [Bend-feature association](./docs/bend-feature-association.md), but its implementation is not part of the immediate roadmap.

For the current drawing workflow, bend lines may be entered or adjusted explicitly as drawing annotations. This minimal representation must not grow into inferred bend operations, automatic process association, or press-brake logic. Never infer bend lines from arbitrary contour vertices or edges.

## Engineering principles

- Deterministic calculations are the numerical source of truth.
- Distinguish input, calculated, reference, assumed, and calibrated values.
- Never silently invent production parameters or alter user geometry.
- Keep units and dimension conventions explicit.
- Keep canonical geometry independent of screen rendering and DXF serialization.
- Use one geometry source for drawing views and exports.
- Keep cutting vectors isolated from bend annotations and other drawing entities.
- Prefer small, testable increments and explicit PR review.

## Calculation conventions

- Bend angle is material rotation through the bend, not the final included angle.
- `BA = angleRad × (insideRadius + K × thickness)`.
- `OSSB = (insideRadius + thickness) × tan(angleRad / 2)`.
- Symmetric bend deduction: `BD = 2 × OSSB - BA`.
- Tangent-segment flat length: straight tangent-to-tangent segments plus bend allowances.
- Outside-dimension flat length: outside leg dimensions minus bend deductions.
- For a linear chain, the number of straight segments/legs equals the number of bends plus one.

A mathematically valid result is not automatically a validated manufacturing result. The current calculation model does not cover all reliefs, trim allowances, springback, collisions, bend sequencing, or manufacturing tolerances.

## Technology

- React 18 + TypeScript
- Vite
- SVG for schematic visualization
- Vitest
- IndexedDB
- Web App Manifest and Service Worker APIs

## Development

```bash
npm install
npm run dev
npm test
npm run build
```

Run the relevant tests and build before manufacturing use; this document does not assert that they pass on every revision.

## Project documents

- [Plan](./Plan.md) — roadmap and implementation priorities.
- [State](./State.md) — verified project state and handoff.
- [Calculation model](./docs/bend-calculation-model.md)
- [Flat-pattern model](./docs/flat-pattern-model.md)
- [Geometry model](./docs/geometry-model.md)
- [Outside-dimension model](./docs/outside-dimension-model.md)
- [K-factor calibration](./docs/k-factor-calibration.md)
- [Process profiles](./docs/process-profiles.md)
- [Process-profile storage](./docs/process-profile-storage.md)
- [Contour model](./docs/contour-model.md)
- [Cutting geometry](./docs/cutting-geometry.md)
- [Part drawing model](./docs/part-drawing-model.md)
- [Bend-feature association proposal](./docs/bend-feature-association.md) — deferred design only.
