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

## 3. Implemented phases

### Phase 1 — Calculation foundation

**Status: implemented in PRs #1–#5 (merged).**

- Single-bend BA, OSSB, and BD.
- Multi-bend flat-pattern length from tangent-to-tangent segments.
- Flat-pattern length from outside leg dimensions to theoretical sharp intersections.
- Input validation and documented calculation conventions.
- Effective K-factor calibration from measured test-bend data.

### Phase 2 — Process-profile workflow

**Status: implemented in PRs #6–#9 (merged).**

- Typed process-profile model and validation.
- Local IndexedDB persistence.
- Mobile UI for list, create, edit, delete, and explicit selection.
- Material/grade, thickness, tooling references, forming method, radius, K-factor, parameter source, status, and calibration metadata.
- Manual calculator mode remains available.

### Phase 3 — Flat-pattern calculation UI

**Status: implemented in PR #10 (merged).**

- Explicit tangent-to-tangent or outside-dimension convention.
- Dynamic linear-chain inputs: one more straight segment/leg than bends.
- Per-bend angles and shared thickness, inside radius, and K-factor.
- Intermediate BA/BD values and final developed length.
- Illustrative sequence schematic and responsive layout.

### Phase 4 — Calibration workflow

**Status: implemented in PR #11 (merged).**

- Capture outside-leg dimensions, bend angles, measured flat length, and notes.
- Calculate effective K-factor deterministically.
- Show process-profile context and require explicit confirmation before applying.
- Protect profiles marked validated from direct overwrite.
- Preserve calibration metadata.

### Phase 5 — Data portability

**Status: implemented in PR #12 (merged) for process profiles.**

- Versioned JSON export/import.
- Validate complete import before persistence.
- Reject malformed records, unsupported versions, and duplicate IDs.
- Atomic IndexedDB batch import; existing records are not silently overwritten.

### Phase 6 — PWA and offline readiness

**Status: implemented in PRs #13–#16 (merged); iPhone scenario tested by user.**

- PWA manifest, app icon, and production service worker.
- Build-specific precaching of production assets.
- Offline app-shell fallback.
- User verified offline launch, calculations, profile access, and profile creation/save on iPhone.

Still unverified: service-worker update behavior and broader browser/device coverage.

### Phase 7 — Tooling catalog

**Status: implemented in PRs #17–#21 (merged).**

- Separate local IndexedDB catalog for punches and dies.
- Mobile catalog management.
- Optional descriptive tooling geometry.
- Process-profile integration with catalog selection and manual ID fallback.
- Versioned JSON backup/restore.
- Detection of missing and wrong-kind profile references.

Tooling geometry remains informational; it does not change calculation outputs.

## 4. Next implementation phase — Geometry Engine

**Status: PRs #24–#27 are merged. PR #28 adds a provisional physical bend-axis layer under an explicit midpoint assumption.**

The developed flat pattern is a straight, collinear path along +X. Bend allowances occupy intervals on that path; bend angles/directions are semantic metadata and do not rotate the flat geometry.

The core now establishes:

- A framework-independent 2D geometry model.
- Explicit units, initially millimetres.
- Stable entity identity and deterministic serialization.
- V1 implementation: points, line segments, and semantic bend-station records only. Defer arcs, circles, and general polylines until a validated topology requires them.
- Closed/open contour semantics, including the rectangular blank model from PR #26.
- Layered drawing data keeps outer cutting edges (`CUT_OUTER`) separate from bend-allowance regions (`BEND_ZONE`) and assumed physical bend-axis lines (`BEND_AXIS`).
- Validation rules for finite coordinates, zero-length segments, continuity, duplicate geometry, and contour closure.
- Deterministic collinear developed-path generation from tangent lengths and calculated bend allowances; bend direction is metadata only.
- PR #26 supports a rectangular blank only for explicit width and square ends; PR #27 projects BA zones across that width. PR #28 places an assumed bend axis at each BA-zone midpoint, explicitly marked as a provisional convention rather than tooling-calibrated positioning.
- Unit tests with known reference geometries.

Do not begin with a general-purpose CAD feature set. The first target is accurate 2D flat-pattern geometry for the currently supported linear-chain bend model.

### Geometry model decisions recorded in V1 specification

1. Coordinate convention and units: X right, Y up, mm.
2. Developed path remains collinear; BA intervals and bend stations are explicit semantic records.
3. Bend direction is up/down/unspecified metadata and never changes flat-path coordinates.
4. The generator consumes calculated BA values from the existing calculation core.
5. Source arrays are retained; profile fingerprint/stale-state tracking is a later increment.
6. PR #26 adds a rectangular blank only for explicit width and square ends.
7. PR #27 adds separate `CUT_OUTER` and `BEND_ZONE` layers. PR #28 adds `BEND_AXIS` at the BA-zone midpoint as an explicit, revisable assumption; it is not a verified machine setup coordinate.

The Geometry Engine must not claim to solve reliefs, arbitrary sheet-metal topology, springback, collisions, bend sequencing, or manufacturing tolerances unless separately modeled and validated.

## 5. Following phases

### Phase 8 — Complete flat-pattern drawing

The current integration preview is deliberately limited to the open collinear developed reference path. This phase expands it into a drawing model only after the required part boundary data is defined:

- Define sheet width, end conditions, perimeter construction, and supported edge treatments.
- Implement a separate closed rectangular cutting contour for constant-width blanks with square ends; keep unsupported edge treatments explicit and rejected.
- Keep the cutting contour, BA bend-zone regions, physical bend-axis lines, and drawing annotations as distinct entity types/layers.
- Generate a complete 2D flat-pattern drawing from canonical geometry.
- Display bend direction/angle and relevant process notes.
- Add dimensions and annotations with explicit units and placement rules.
- Keep drawing annotations separate from cutting geometry.
- Make it possible to review the result on an iPhone.

### Phase 9 — Mobile drawing editor

Implement only the editing capabilities required for the Bend-Cut workflow:

- Touch-friendly pan and zoom.
- Selection and inspection of entities.
- Numeric editing of coordinates, lengths, angles, and radii.
- Add/edit/delete supported geometry.
- Undo/redo.
- Local save and reopen through IndexedDB.
- Clear distinction between calculated geometry and user-edited geometry.
- Warn when source calculation parameters change and a derived drawing may need regeneration.

Do not attempt to reproduce a full desktop CAD interface.

### Phase 10 — DXF export

- Select and document the initial DXF version based on AutoCAD compatibility testing.
- Export at 1:1 scale in millimetres.
- Define stable layer names and entity semantics.
- DXF export is exclusively for metal cutting.
- Include only validated cutting vectors: outer contours, inner contours, and holes.
- Exclude bend axes/zones, dimensions, text, annotations, and construction geometry.
- Validate DXF syntax, units, coordinates, closure, and entity types.
- Test files in the user's target AutoCAD environment.

DXF is geometry exchange, not CNC G-code. CAM remains responsible for toolpaths, kerf compensation, lead-ins, nesting, and machine-specific output.

### Phase 11 — Finished-part drawing and broader geometry

Only after flat-pattern geometry and DXF are reliable:

- Generate a finished/bent-part 2D drawing from the same part definition.
- Explore additional supported part topologies and geometric features.
- Consider 3D visualization/assembly as a separate future roadmap item, not part of the current scope.

## 6. Explicitly out of scope for the near term

- General-purpose CAD replacement.
- Full 3D modeling or assembly design.
- CNC G-code generation.
- Automatic discovery of production K-factor or inside radius.
- AI-generated numerical engineering parameters.
- Cloud synchronization and multi-user collaboration.
- Automatic modification of process profiles based on unreviewed measurements.
- Complex sheet-metal features without a validated calculation/geometry model.

## 7. Definition of done

- Scope and assumptions are documented.
- Geometry/calculation behavior is deterministic and independently testable.
- Units and dimension conventions are explicit.
- Existing profile and tooling data remain compatible.
- Empty, invalid, and error states are handled.
- Relevant tests and build are run where possible; otherwise validation limitations are stated.
- DXF output is tested in AutoCAD before being described as compatible or manufacturing-ready.
- Changes are proposed through a PR. Never merge without explicit user approval.


### Geometry Engine V2 — general polygon contours (current PR)

**Status: implementation proposed in PR; not yet merged.**

- Add a framework-independent polygon-ring representation using ordered 2D vertices in millimetres; closing edge is implicit.
- Model one outer material boundary and zero or more inner openings.
- Validate finite coordinates, minimum vertex count, duplicate closing point, zero-length edges, non-zero area, self-intersections, unique IDs, strict hole containment, and hole-hole overlap/touch/containment.
- Preserve coordinate values and winding; do not normalize or silently alter geometry.
- Keep this model independent of the existing developed path, rectangular blank, bend zones, and bend axes.
- Initial scope is straight polygon edges only; no arcs, multiple outer islands, bend associations, editor, or DXF.
- Specification: `docs/contour-model.md`.

Next increment after review: add geometry-to-drawing integration only after deciding how arbitrary contour geometry and bend/process metadata are associated. Do not infer bend axes from contour edges.


### Geometry Engine V2 — contour topology (PR #29 merged)

- Polygon contours represent one outer perimeter and zero or more inner openings using ordered 2D vertices in mm.
- Ring closure is implicit; coordinates and winding are preserved.
- Validation covers finite coordinates, zero-length edges, area, self-intersections, unique IDs, strict inner containment, and hole overlap/touch/containment.
- Straight edges only; no arcs, islands, bend associations, or DXF.

### Geometry Engine V2 — cutting vector layers (PR #30 current branch)

- Convert a validated contour set into a cutting-only model with one `CUT_OUTER` path and zero or more `CUT_INNER` paths.
- Preserve exact source coordinates and retain source contour-set ID.
- Keep bend zones/axes, dimensions, annotations, and construction geometry outside the cutting model.
- Validate path roles, closure, finite coordinates, unique IDs, and exact source correspondence.
- This is not yet integrated into `FlatPatternDrawing` and does not serialize DXF.

Next: review topology/edge-case coverage, then design a canonical part drawing model that explicitly combines cutting contours with independently sourced bend features. Do not infer bend locations from perimeter vertices.


### Geometry Engine V2 — canonical part drawing composition (PR #31 proposed)

- Compose the validated polygon contour set, cutting-only paths, and independently supplied bend-axis features.
- Preserve the strict cutting export boundary: only `CUT_OUTER` and `CUT_INNER` belong to cutting geometry; `BEND_AXIS` is a separate drawing layer.
- Bend axes require explicit line coordinates, direction, angle, and provenance. Never infer their positions from perimeter geometry.
- Initial scope is a framework-independent data model and validation only. No editor, dimensions, bend-zone generation, DXF serialization, or tooling calibration.
- Specification: `docs/part-drawing-model.md`.


### PR #32 — canonical part drawing validation hardening (proposed)

- Validate polygon topology of each cutting path even when source models are not supplied to the validator.
- Record both source contour-set and source cutting-geometry IDs.
- Deep-copy cutting coordinates during composition to avoid shared mutable arrays.
- Return validation errors for malformed layer structures rather than throwing.
- Add regression tests for self-intersections, source identity mismatch, mutation isolation, and malformed layers.


### PR #33 — geometry runtime validation hardening (in progress)

- Harden polygon contour, part contour-set, cutting geometry, and canonical part drawing validators against malformed runtime values.
- Reject null/non-object structures, missing or non-array vertex collections, malformed layer arrays, and invalid coordinate objects with structured errors rather than uncaught exceptions.
- Keep builders strict: composing invalid geometry throws; validation functions return structured results.
- Add regression tests and document the defensive validation boundary.
