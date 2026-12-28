# Bend-Cut — Product and Implementation Plan

**Planning baseline:** 2026-12-28  
**Repository:** `Anton-dot911/bend-cut`

## 1. Immediate product goal

Build a practical mobile-first 2D engineering workflow for sheet-metal parts:

`Part geometry → Flat pattern → Technical drawing → Cutting DXF → AutoCAD / CAM`

The immediate scope is:
1. Create and edit part contours and openings.
2. Generate and adjust flat-pattern geometry.
3. Create technical drawings with dimensions and the minimum bend-line information needed for the drawing.
4. Export validated cutting-only DXF.
5. Verify exported files in the target AutoCAD/CAM workflow.

The user must be able to work on an iPhone/tablet, save locally, and continue later on a desktop.

A full technological bend-operation model is explicitly deferred. It is not a prerequisite for delivering the current drawing and cutting workflow.

## 2. Product and engineering constraints

1. Deterministic calculation logic remains the numerical source of truth.
2. Never infer or silently insert production parameters.
3. Distinguish input, calculated, reference, assumed, and calibrated values.
4. Preserve explicit units and dimension conventions.
5. Use a canonical geometry model as the source for drawing views and exports.
6. Keep geometry independent of UI rendering and DXF serialization.
7. Keep cutting geometry separate from bend lines, dimensions, text, and construction geometry.
8. Preserve existing local records, stable IDs, and process-profile behavior.
9. Offline/local storage is not cloud synchronization or backup.
10. Deliver small, reviewable increments through PRs; repository owner reviews and merges manually.

## 3. Implemented foundations

### Calculation and process profiles
- Single-bend BA, OSSB, and BD.
- Multi-bend flat-pattern length using tangent-to-tangent segments or outside dimensions to theoretical sharp intersections.
- Effective K-factor calculation from measured test-bend data.
- Local process profiles with explicit selection, calibration confirmation, and versioned JSON backup/restore.
- Local punch/die catalogs with stable IDs and profile references.

### PWA and offline
- React/Vite mobile-first PWA with IndexedDB persistence and service-worker asset caching.
- User-verified installed iPhone app launches in airplane mode; calculations and local profiles remain accessible and editable.
- Broader device/browser and service-worker update behavior still require verification.

### Geometry Engine V1
- Deterministic developed reference path from straight tangent lengths and calculated bend allowances.
- Explicit bend stations and BA intervals.
- Rectangular blank boundary for explicit width and square ends.
- Separate `CUT_OUTER`, `BEND_ZONE`, and provisional `BEND_AXIS` layers.
- The BA-zone midpoint axis is a provisional drawing convention, not a production-calibrated location.

### Geometry Engine V2
- `PartContourSet`: one outer polygon and zero or more inner openings, ordered vertices in mm, implicit closure.
- Polygon topology validation: finite coordinates, non-zero edges/area, no self-intersections, strict hole containment, no hole overlap/touch/containment.
- Cutting-only vector model: `CUT_OUTER` and `CUT_INNER`; no bend axes/zones or annotations.
- Canonical `PartDrawing` composition with separately supplied bend-axis features and explicit provenance.
- Source identity, topology checks, deep-copy isolation, and defensive runtime validation.

## 4. Geometry implementation record

| PR | Scope | Status |
|---|---|---|
| #24 | Geometry Core V1 | Merged |
| #25 | Calculator integration with developed reference path | Merged |
| #26 | Rectangular blank contour | Merged |
| #27 | Layered flat-pattern drawing model | Merged |
| #28 | Provisional bend-axis layer at BA-zone midpoint | Merged |
| #29 | General polygon contour model | Merged |
| #30 | Cutting-only vector geometry | Merged |
| #31 | Canonical part drawing composition | Merged |
| #32 | Part drawing validation hardening and source identity | Merged |
| #33 | Runtime validation hardening for malformed geometry | Merged |

PR #33 merge commit: `2c2049d120e94334c4f72e7fb3af8d99ff4444b0`. Vercel combined status on that merge commit was previously verified as `success`.

## 5. Immediate implementation roadmap

### Phase A — Audit and complete the geometry-to-drawing foundation
- Inspect the current source tree and tests before selecting implementation details.
- Identify the gap between existing `PartContourSet`, cutting geometry, and `PartDrawing`.
- Define a minimal canonical drawing document that can hold cutting contours and non-cutting drawing annotations without mixing their responsibilities.
- Preserve explicit coordinate system, millimetres, contour closure rules, stable IDs, and source provenance.
- Decide how calculated flat-pattern geometry maps into the canonical contour model.
- Do not assume the existing linear-chain schematic is a general sheet-metal flat-pattern generator.

**Exit criteria:** one validated geometry document can be rendered consistently and distinguishes cutting paths from drawing-only information.

### Phase B — Flat-pattern geometry
- Support the first useful, explicitly bounded set of part shapes and edge conditions.
- Connect calculation results to flat-pattern coordinates without losing source dimensions or calculation conventions.
- Allow explicit manual corrections where automation is not yet supported.
- Detect stale derived geometry when source dimensions or calculation inputs change.
- Add representative engineering test cases before expanding shape complexity.

**Exit criteria:** supported test parts produce deterministic flat-pattern contours with documented assumptions and repeatable dimensions.

### Phase C — 2D technical drawing editor
- Mobile-friendly pan, zoom, selection, and inspection.
- Create/edit/delete supported contours and drawing entities.
- Numeric coordinate/dimension editing; avoid touch-only precision for engineering values.
- Add drawing dimensions, notes, and explicitly entered bend lines as non-cutting entities.
- Undo/redo and local save/reopen through IndexedDB.
- Clearly distinguish generated geometry from manual overrides.
- Prevent annotations and bend lines from entering the cutting geometry/export path.

**Exit criteria:** user can create, revise, save, reopen, and inspect a supported part drawing on iPhone/tablet.

### Phase D — Cutting DXF export
- Select and document an initial DXF version based on compatibility testing.
- Export at 1:1 scale in millimetres.
- Define stable layer names and entity semantics.
- Export only validated closed `CUT_OUTER` and `CUT_INNER` contours, including holes/cutouts.
- Exclude bend axes/lines/zones, dimensions, text, annotations, centerlines, and construction geometry.
- Validate units, coordinates, closure, topology, and supported entity types.
- Test files in the user's target AutoCAD/CAM workflow.

**Exit criteria:** representative DXFs open correctly at the expected scale and contain only intended cutting geometry.

### Phase E — Finished-part drawing
- Generate a formed-part technical view from the same part definition where the required geometry is available.
- Keep this downstream of reliable flat-pattern and DXF foundations.

## 6. Minimal bend-line policy for the immediate scope

The immediate product needs bend-line information only as part of technical drawing documentation.

- Bend lines may be entered or adjusted explicitly by the user.
- Store them as drawing-only entities with coordinates and clear provenance.
- Do not infer their positions from contour edges, vertices, polygon order, or BA-zone midpoint assumptions.
- Do not implement bend operation lifecycle, contour/process association, press-brake semantics, sequence, collision, or tooling-derived geometry in this phase.
- Bend annotations must never be exported to the cutting DXF.

This is intentionally a minimal drawing capability, not a partial implementation of the deferred technological model.

## 7. Deferred: full technological bend model

The design proposal in `docs/bend-feature-association.md` is retained for a later phase. Its proposed first-class bend operation, geometry-revision fingerprint, process/calibration linkage, stale-state lifecycle, and bend validation are not immediate implementation requirements.

Revisit only when a concrete production workflow requires operation-level bend data or automatic generation/validation of bend lines. Do not block technical drawings or cutting DXF on this module.

## 8. Explicitly out of scope for the near term

- General-purpose CAD replacement.
- Full 3D modeling or assembly design.
- CNC G-code generation.
- Automatic discovery of production K-factor or inside radius.
- AI-generated numerical engineering parameters.
- Cloud synchronization and multi-user collaboration.
- Automatic modification of process profiles from unreviewed measurements.
- Full press-brake process planning, bend sequencing, collision analysis, or tooling simulation.

## 9. Definition of done

- Scope, supported geometry, units, and assumptions are documented.
- Geometry/calculation behavior is deterministic and independently testable.
- Cutting geometry and drawing-only entities are structurally separated.
- Existing profile/tooling data remain compatible.
- Invalid and stale states are explicit; no silent geometry repair.
- Relevant tests and build are run where possible; limitations are stated.
- DXF is tested in AutoCAD/CAM before being described as compatible or manufacturing-ready.
- Changes are proposed through a PR. Never merge without explicit user approval.
