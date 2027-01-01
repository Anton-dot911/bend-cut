# Bend-Cut

Bend-Cut is a mobile-first sheet-metal engineering assistant for creating 2D part geometry, flat-pattern drawings, technical drawing information, and cutting DXF.

## Current priority
Deliver a reliable workflow:

`Part geometry → Flat pattern → Technical drawing → Cutting DXF → AutoCAD / CAM`

The immediate milestone is practical verification of the implemented rectangular-base perimeter workflow with independent multi-bend edge chains. A full technological bend-operation model remains deferred. The application is intended for iPhone/tablet use with local offline work and later continuation on desktop.

## Fundamental invariant: nominal geometry

All drawings and DXF files produced by Bend-Cut represent and preserve the **nominal geometry of the part and its exact specified dimensions**.

- Geometry in Bend-Cut describes the designed part, not a cutting-tool centerline.
- The current application does **not** generate CNC/laser/plasma cutting toolpaths.
- The current application does **not** apply kerf compensation or offset contours.
- DXF export must preserve nominal geometry at 1:1 scale in millimetres, without kerf compensation.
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
The calculator currently creates a square-ended rectangular blank from tangent-to-tangent developed length and explicit width. It does not infer holes, reliefs, bend lines, or dimensions. The V3 document-level edit/recompute workflow is integrated into the saved-document panel with contour/segment selection and numeric LINE/ARC editing. Recompute and save are separate explicit actions; save is enabled only for `VALID` geometry. Undo/redo and graphical point/handle manipulation are not implemented yet. The separate perimeter calculator implements stepped flat-pattern generation and DXF serialization for supported inputs. General production geometry, external AutoCAD/CAM validation, and cutting toolpath generation remain future work. Stale V3 records can be read and identified in the saved-document list; writes remain strict.

## Cutting DXF invariant
Cutting DXF must contain only validated **nominal** outer and inner cutting contours, including holes and cutouts. It must preserve exact nominal dimensions and must not include kerf compensation or toolpath offsets. Bend lines, dimensions, text, notes, centerlines, and construction geometry must never enter the cutting export. Exact circles serialize as native DXF CIRCLE entities, not polygon approximations. Export must reject stale or invalid derived geometry.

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

## Perimeter workflow — implementation through PR #74

- PR #62–#65: perimeter source contract, independent multi-bend chains, tangent normalization with explicit endpoint references.
- PR #66 reverted #65 accidentally; PR #68 restored it. PR #67 added stepped flat bands and explicit corner trims.
- PR #69: mobile manual perimeter input and live flat preview.
- PR #70: circular holes and rounded rectangular openings in developed XY, with validated analytic V3 projection.
- PR #71: separate flat bending SVG and nominal cutting DXF (provisional R2000, native LINE/ARC/CIRCLE, mm, no drawing-only entities).
- PR #72: versioned named source drafts, save/copy/reopen/delete in a separate IndexedDB store.
- PR #73: physical formed central sections XZ/YZ, actual R and R+t; K affects development only.
- PR #74: three formed orthographic wireframe views, including cutouts lying completely on one planar patch.

The perimeter workflow is implemented for the stated supported cases, not yet accepted for production. Generated bending axes remain separate derived drawing metadata; the parametric project is the editable source of truth. Full visibility-classified dimensioned formed drawings, features crossing bend zones, automatic formed-coordinate preservation of cutouts after parameter changes, general reliefs, forming feasibility and external CAD/CAM validation remain outstanding.

**Current priority:** practical acceptance, not expansion of features. See [Дно reference acceptance](./docs/dno-acceptance.md). The partial A-A check has an independently calculated expected original flat X of 1031.349114556 mm (drawing: 1031.35 mm) and modified X of 1033.089380099 mm, assuming the stated outside-sharp references. The complete part is not yet reproduced.
