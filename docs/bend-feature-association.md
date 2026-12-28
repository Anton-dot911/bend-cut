# Bend-feature association specification (deferred proposal)

**Status:** deferred future design. This specification is retained as a reference only. It is not part of the immediate technical-drawing and cutting-DXF implementation scope. No runtime model or manufacturing behavior is implemented by this document.

## 1. Why this proposal is deferred

The immediate Bend-Cut objective is to create technical drawings, flat patterns, and cutting DXF. That workflow does not require a complete technological bend-operation model.

For the current scope, bend lines may be entered or adjusted explicitly as drawing-only entities. They must remain separate from cutting contours and must never be exported to cutting DXF.

Revisit this proposal only when a concrete production workflow requires operation-level bend data, automatic bend-line derivation, or process-aware validation.

## 2. Future design direction

If/when the module is activated, prefer a first-class `BendFeature` or `BendOperation`, distinct from a rendered `BEND_AXIS` drawing entity.

The conceptual model may include:
- stable feature ID;
- owning part contour-set ID;
- deterministic fingerprint of the exact source geometry revision;
- explicit finite axis segment in the part's local 2D coordinate system, in millimetres;
- material rotation angle and explicitly defined direction convention;
- inside radius and bend allowance with source/provenance;
- optional process-profile or calibration revision reference;
- explicit status for manual, calculated, assumed, or calibrated values.

These are design concepts, not current application capabilities or requirements for the immediate roadmap.

## 3. Coordinate and geometry principles

- Use the owning part's local X/Y coordinate frame, in millimetres.
- The axis should be a finite segment with explicit endpoints, not an infinite line.
- Never infer its position from arbitrary contour vertices, edge order, or an assumed BA-zone midpoint.
- Do not introduce polygon edge-index references until stable edge identity and edit/migration semantics exist.
- Screen position, zoom, and rotation must not affect internal geometry or source fingerprints.

## 4. Future lifecycle and validation concerns

A future implementation should define:
- deterministic geometry-revision identity and stale-source detection;
- explicit association and re-association behavior after contour edits;
- parameter provenance and reproducibility for calculated values;
- stale-state behavior after relevant process/calibration changes;
- valid axis intersections for reliefs, notches, and interrupted bends;
- structured validation errors without silent coordinate movement or repair.

Do not claim manufacturing feasibility from polygon or line validation alone.

## 5. Cutting export boundary

Bend features are never cutting geometry. Cutting DXF must consume only validated `CUT_OUTER` and `CUT_INNER` paths, including holes and cutouts. It must exclude bend axes/lines/zones, dimensions, text, annotations, and construction geometry.

## 6. Deferred topics

The following remain out of scope until supported by a real part/process example:
- stable polygon edge IDs and edge-to-bend references;
- bend-region/face topology and material-side classification;
- axis endpoint rules for reliefs and interrupted bends;
- multiple bend segments belonging to one operation;
- bend sequence, collisions, press-brake feasibility, springback, and compensation;
- automatic axis offsets from punch/die geometry;
- process-aware bend validation and automatic bend-line generation.

This document does not assert that any of these capabilities are implemented.
