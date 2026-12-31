# Bend-Cut

Bend-Cut is a mobile-first sheet-metal engineering assistant for creating 2D part geometry, flat-pattern drawings, technical drawing information, and cutting DXF.

## Current priority
Deliver a reliable workflow:

`Part geometry → Flat pattern → Technical drawing → Cutting DXF → AutoCAD / CAM`

The immediate milestone is manual parameter-driven development of a rectangular part with up to four perimeter flanges. A full technological bend-operation model remains deferred. The application is intended for iPhone/tablet use with local offline work and later continuation on desktop.

## Fundamental invariant: nominal geometry

All drawings and DXF files produced by Bend-Cut represent and preserve the **nominal geometry of the part and its exact specified dimensions**.

- Geometry in Bend-Cut describes the designed part, not a cutting-tool centerline.
- The current application does **not** generate CNC/laser/plasma cutting toolpaths.
- The current application does **not** apply kerf compensation or offset contours.
- Future DXF export must preserve nominal geometry at 1:1 scale in millimetres, without kerf compensation.
- Cutting-side selection, lead-in/lead-out, toolpath offsets, and kerf compensation are separate future CAM/toolpath-stage concerns.
- If external CAM applies kerf compensation, Bend-Cut's nominal DXF must remain uncompensated to prevent double compensation.
- Any future compensated output must be explicitly distinguished from nominal drawings and source geometry.

This invariant applies to outer contours, inner contours, holes, cutouts, dimensions, previews, saved drawing documents, and exported files.

## Implemented foundation
- Sheet-metal bend calculations: BA, OSSB, BD, multi-bend flat-pattern length, and measured K-factor calibration.
- Local process profiles and punch/die catalogs with backup/restore.
- PWA with IndexedDB and offline asset caching.
- Geometry Engine V1/V2: deterministic developed reference path, bend stations, validated polygon contours, topology validation, and cutting-only polygon paths.
- Canonical Drawing Document V1: versioned mm-based polygon document with separate drawing-only bend lines, dimensions, and notes.
- Canonical Drawing Document V2: exact circular through-holes stored as center/radius entities, with strict topology and clearance validation.
- Canonical Drawing Document V3: exact analytic LINE/ARC contours and native center/radius circular holes, with analytic topology, clearance, and cutting-source correspondence validation.
- IndexedDB persists V1/V2/V3 documents in the existing object store; schema versions remain explicit and no records are rewritten or migrated.
- Cutting Geometry V2: separate `CUT_OUTER`, `CUT_INNER`, and exact `CUT_CIRCLES` layers. Circle tessellation is not used for manufacturing geometry.
- Drawing Document Persistence: local IndexedDB repository supporting V1/V2/V3 without silent migration or rewriting existing records.
- Saved Drawing Documents: list, open/reload, delete, polygon and exact-circle SVG preview.
- Rectangular blank conversion and calculator-to-document workflow for tangent-to-tangent mode.
- Analytic circle/arc primitives and display-only preview sampling.
- Analytic contour segment primitives: exact line/arc entities, derived arc endpoints, directional sweep, pairwise line-line/line-arc/arc-arc intersection predicates, connectivity and self-intersection validation.
- Analytic cross-contour topology validation: analytic point-in-contour classification, strict inner-contour containment, boundary contact/crossing detection, and rejection of touching, overlapping, or nested inner openings (PR #46).
- Analytic Cutting Geometry V1 runtime builder and strict source-correspondence validator: exact LINE/ARC parameters and native circle center/radius records are preserved; preview tessellation and CAM compensation are excluded (PR #52).
- Derived-geometry status detection for V3: reports `VALID`, `STALE`, or `INVALID` by comparing persisted cutting geometry with a deterministic projection of current source geometry. Detection is read-only; stale records remain readable and are identified in the saved-document list, while save operations require `VALID` geometry (PR #56 and #57).
- Validated analytic contour editing primitive: replaces one contour's ordered segment list on an immutable candidate and accepts it only after complete contour-set and cross-contour topology validation (PR #58).
- DrawingDocument V3 edit/recompute domain workflow: edits preserve the old cutting projection and become `STALE`; explicit recompute rebuilds and validates nominal cutting geometry. Persistence remains a separate strict operation (PR #59).
- V3 contour editor UI: select a contour and LINE/ARC segment, edit exact numeric coordinates or arc parameters, validate/apply the candidate, explicitly recompute stale derived geometry, and save only when status is `VALID` (PR #60).

## Current limitations
The calculator currently creates a square-ended rectangular blank from tangent-to-tangent developed length and explicit width. It does not infer holes, reliefs, bend lines, or dimensions. The V3 document-level edit/recompute workflow is integrated into the saved-document panel with contour/segment selection and numeric LINE/ARC editing. Recompute and save are separate explicit actions; save is enabled only for `VALID` geometry. Undo/redo and graphical point/handle manipulation are not implemented yet. General production flat-pattern generation, DXF serialization, external AutoCAD/CAM validation, and cutting toolpath generation remain future work. Stale V3 records can be read and identified in the saved-document list; writes remain strict.

## Cutting DXF invariant
Cutting DXF must contain only validated **nominal** outer and inner cutting contours, including holes and cutouts. It must preserve exact nominal dimensions and must not include kerf compensation or toolpath offsets. Bend lines, dimensions, text, notes, centerlines, and construction geometry must never enter the cutting export. Exact circles must eventually serialize as native DXF CIRCLE entities, not polygon approximations. Future export must reject stale or invalid derived geometry.

## Development
```bash
npm install
npm run dev
npm test
npm run build
```

Relevant project documents:
- [Plan](./Plan.md)
- [State](./State.md)
- [Drawing document model](./docs/drawing-document-model.md)
- [Drawing document persistence](./docs/drawing-document-persistence.md)
- [Analytic curve geometry](./docs/analytic-curves.md)
- [Analytic contour segment model](./docs/analytic-contour-segment-model.md)
- [Analytic cutting geometry contract](./docs/analytic-cutting-geometry.md)
- [Geometry model](./docs/geometry-model.md)
- [Contour model](./docs/contour-model.md)
- [Cutting geometry](./docs/cutting-geometry.md)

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
