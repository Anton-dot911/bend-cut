# Bend-Cut — Product and Implementation Plan

**Planning baseline:** 2026-12-22  
**Repository:** `Anton-dot911/bend-cut`

## 1. Product direction

Bend-Cut is a mobile engineering assistant whose primary job is to calculate the parameters required for sheet-metal flat patterns and create finished flat-pattern drawings.

The main user scenario is mobile-first: create or calculate a part on an iPhone/tablet while travelling, save it locally, and continue the work later on a desktop computer in AutoCAD or CAM software.

Bend-Cut is not a general-purpose CAD system. Prioritize a reliable workflow:

`Part inputs → Calculation → Canonical geometry → Drawing → DXF → AutoCAD / CAM`

## 2. Product and engineering constraints

1. Deterministic calculation logic remains the numerical source of truth and is independently testable.
2. Never infer or silently insert production parameters.
3. Clearly distinguish input, calculated, reference, assumed, and calibrated values.
4. Preserve explicit dimension conventions and units.
5. Generate every drawing/export from one canonical geometry model.
6. Keep geometry independent of UI rendering and DXF serialization.
7. Keep cutting geometry separate from bend lines, dimensions, text, and construction geometry.
8. Preserve existing local records, stable IDs, and process-profile behavior.
9. Offline/local storage must not be described as cloud synchronization or backup.
10. Deliver small, reviewable increments through PRs. The repository owner reviews and merges manually.

## 3. Implemented foundations

### Calculation and process profiles

- Single-bend BA, OSSB, and BD.
- Multi-bend flat-pattern length using tangent-to-tangent segments or outside dimensions to theoretical sharp intersections.
- Effective K-factor calculation from measured test-bend data.
- Local process profiles with explicit selection, calibration confirmation, and versioned JSON backup/restore.
- Local punch/die catalogs with stable IDs and profile references.

### PWA and offline

- React/Vite mobile-first PWA with IndexedDB persistence and service-worker asset caching.
- User verified installed iPhone app launches in airplane mode, calculations work, profiles remain accessible, and new profiles can be saved offline.
- Broader device/browser and service-worker update behavior still require verification.

### Geometry Engine V1

- Deterministic developed reference path generated from straight tangent lengths and calculated bend allowances.
- Explicit bend stations and BA intervals.
- Rectangular blank boundary for explicit width and square ends.
- Separate `CUT_OUTER`, `BEND_ZONE`, and provisional `BEND_AXIS` layers.
- Bend-axis midpoint is an explicit assumption, not tooling-calibrated production positioning.

### Geometry Engine V2

- `PartContourSet`: one outer polygon and zero or more inner openings, ordered vertices in mm, implicit closure.
- Polygon topology validation: finite coordinates, non-zero edges/area, no self-intersections, strict hole containment, no hole overlap/touch/containment.
- Cutting-only vector model: `CUT_OUTER` and `CUT_INNER`; no bend axes/zones or annotations.
- Canonical `PartDrawing` composition with separately supplied `BEND_AXIS` features, explicit coordinates, angle, direction, and provenance.
- Source geometry identity, topology checks, deep-copy isolation, and defensive runtime validation.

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

PR #33 merge commit: `2c2049d120e94334c4f72e7fb3af8d99ff4444b0`. Vercel combined status on that merge commit was verified as `success`.

## 5. Next implementation phase — explicit bend association

Before implementing a drawing editor or DXF, define how a bend feature is associated with a part's geometry and forming operation.

Questions the model must resolve explicitly:

- Is a bend associated with a contour edge, a pair of edges, a face/region, or a process operation?
- How is the bend line represented relative to the part coordinate system?
- How are bend direction, angle, inside radius, allowance, and provenance represented without duplicating or contradicting calculation data?
- How is the association kept valid when the source contour changes?
- Which values are manually specified, calculated, assumed, or calibrated?

Constraints:

- Never infer bend axes from arbitrary perimeter vertices or edges.
- Keep bend features separate from cutting vectors.
- Preserve source IDs and explicit provenance.
- Reject ambiguous or stale associations rather than silently moving bend lines.
- Do not claim manufacturing feasibility from topology validation alone.

Recommended next increment: specify bend-feature association semantics and validation rules in `docs/bend-feature-association.md`. The proposal uses explicit axis coordinates plus contour-set identity and a geometry-revision fingerprint; it avoids unstable polygon edge-index references because current edges have no stable IDs. This remains design-only until reviewed. Do not add UI or DXF in that increment.

## 6. Following phases

### Phase 9 — Drawing annotations and dimensions

- Add dimensions, bend direction/angle annotations, and process notes as separate non-cutting entities.
- Define units, dimension references, and placement rules.
- Ensure annotation data cannot leak into cutting geometry.

### Phase 10 — Mobile drawing review/editor

- Touch-friendly pan and zoom.
- Select and inspect entities.
- Numeric editing of supported geometry.
- Add/edit/delete supported entities with undo/redo.
- Local save/reopen through IndexedDB.
- Distinguish calculated geometry from user edits and detect stale derived drawings.

### Phase 11 — DXF export

- Select and document the initial DXF version based on AutoCAD compatibility testing.
- Export at 1:1 scale in millimetres.
- Define stable layer names and entity semantics.
- Export exclusively validated cutting vectors: outer contours, inner contours, and holes.
- Exclude bend axes/zones, dimensions, text, annotations, and construction geometry.
- Validate syntax, units, coordinates, closure, and entity types.
- Test files in the user's target AutoCAD/CAM workflow before claiming compatibility or manufacturing readiness.

DXF is geometry exchange, not CNC G-code. CAM remains responsible for toolpaths, kerf compensation, lead-ins, nesting, and machine-specific output.

### Phase 12 — Finished-part drawing and broader geometry

Only after flat-pattern geometry and DXF are reliable:
- Generate a finished/bent-part 2D drawing from the same part definition.
- Expand supported topologies/features only with validated models.
- Consider 3D visualization/assembly as a separate future scope.

## 7. Explicitly out of scope for the near term

- General-purpose CAD replacement.
- Full 3D modeling or assembly design.
- CNC G-code generation.
- Automatic discovery of production K-factor or inside radius.
- AI-generated numerical engineering parameters.
- Cloud synchronization and multi-user collaboration.
- Automatic modification of process profiles based on unreviewed measurements.
- Complex sheet-metal features without a validated calculation/geometry model.

## 8. Definition of done

- Scope and assumptions are documented.
- Geometry/calculation behavior is deterministic and independently testable.
- Units and dimension conventions are explicit.
- Existing profile and tooling data remain compatible.
- Invalid and error states are handled.
- Relevant tests and build are run where possible; otherwise validation limitations are stated.
- DXF output is tested in AutoCAD before being described as compatible or manufacturing-ready.
- Changes are proposed through a PR. Never merge without explicit user approval.


### Bend-feature association specification (design proposal)

- First-class bend operation, separate from the drawing's `BEND_AXIS` display entity.
- Explicit finite axis segment in the part's local mm coordinate frame.
- Association to a specific contour-set ID and deterministic source-geometry fingerprint.
- Explicit source/status for angle, direction, radius, allowance, and process/calibration references.
- Stale geometry/process context requires explicit review; no silent axis movement or recalculation.
- Polygon edge references are deferred until stable edge identity exists.
- See `docs/bend-feature-association.md`. No runtime implementation is included in this documentation increment.
