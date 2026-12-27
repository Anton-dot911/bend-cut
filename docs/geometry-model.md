# Canonical 2D Geometry Model — V1

**Status:** implementation baseline.  
**Units:** millimetres (mm).  
**Scope:** tangent-to-tangent linear-chain flat-pattern calculation.

## 1. Purpose and boundary

The Geometry Engine converts calculation results into framework-independent 2D geometry. It is the source model for later SVG rendering, drawing annotations, and DXF serialization. It must not depend on React, SVG, canvas, browser APIs, or DXF libraries.

V1 creates an **open developed reference path** and semantic bend stations. PR #26 adds a separate rectangular blank boundary for an explicitly supplied width and square ends. Neither model alone is a complete manufacturing drawing. Never label the open reference path as a cutting profile or production drawing.

## 2. Flat-pattern geometry convention

A critical distinction: the formed part profile and its flat pattern are different geometries.

The existing tangent-to-tangent calculator returns straight tangent lengths and bend allowances (BA). When the part is unfolded, all material length lies on one straight developed axis. Therefore V1 coordinates are collinear along +X; bend angle and bend direction are metadata and **must not turn the 2D developed path**.

For N bends there are N+1 straight tangent segments and N bend allowances:

`FlatLength = Σ(straightSegments) + Σ(bendAllowances)`

For each bend i:
- `zoneStart` is the developed distance at the end of straight segment i;
- `zoneEnd = zoneStart + BA[i]`;
- `station = (zoneStart + zoneEnd) / 2` is the center of the developed bend zone;
- the next straight segment begins at `zoneEnd`.

The bend station is a semantic location, not a full-width bend line. Sheet width is not available, so V1 must not fabricate a transverse line. The bend direction is `up`, `down`, or `unspecified`; current calculator inputs may not provide it, so `unspecified` is valid and must remain explicit.

The flat developed path does not draw a formed bend arc. BA already represents the neutral-axis arc length in the flat development. A formed-part profile belongs to a separate future model.

## 3. Coordinate system and precision

- Cartesian 2D coordinates: X increases right; Y increases up.
- All linear values are millimetres.
- V1 path starts at (0, 0) and ends at (FlatLength, 0).
- No implicit unit conversion or domain-layer rounding.
- Coordinates are finite IEEE-754 numbers.
- A documented tolerance is used only for validation, never to silently snap or rewrite coordinates.

## 4. Canonical entities

```ts
type Point2D = { x: number; y: number };
type LengthUnit = "mm";

type LineSegment = {
  id: string;
  kind: "line";
  role: "straight" | "bend-allowance";
  sourceIndex: number;
  start: Point2D;
  end: Point2D;
  length: number;
};

type DevelopedPath = {
  id: string;
  kind: "developed-path";
  unit: LengthUnit;
  segments: LineSegment[];
  totalLength: number;
  closed: false;
};

type BendStation = {
  id: string;
  kind: "bend-station";
  bendIndex: number;
  zoneStart: number;
  zoneEnd: number;
  station: number;
  bendAllowance: number;
  angleDeg: number;
  direction: "up" | "down" | "unspecified";
};

type GeometryDocument = {
  schemaVersion: 1;
  id: string;
  unit: LengthUnit;
  developedPath: DevelopedPath;
  bendStations: BendStation[];
  source: {
    calculationMode: "tangent-to-tangent";
    straightSegments: number[];
    bendAllowances: number[];
    bendAnglesDeg: number[];
    bendDirections: Array<"up" | "down" | "unspecified">;
  };
};
```

These types define the initial developed-path contract. The rectangular blank boundary is a separate extension in `blank.ts`; do not add arcs, circles, or generic polylines speculatively.

## 5. Generation algorithm

Input arrays must satisfy:
- at least one straight segment;
- `straightSegments.length === bendAllowances.length + 1`;
- `bendAnglesDeg.length === bendAllowances.length`;
- if directions are supplied, their count equals bend count.

All straight lengths and bend allowances must be finite and strictly positive for geometry generation. Angles must be finite and in (0, 180]. Direction defaults to the explicit value `unspecified` when omitted.

Starting at x = 0:
1. Add straight segment i from current X to X + straightSegments[i].
2. If bend i follows, record zoneStart = X, zoneEnd = X + BA[i], station = midpoint.
3. Add a bend-allowance segment across that zone and advance X to zoneEnd.
4. Continue with the next straight segment.

All generated segment endpoints lie on Y = 0. The final X must equal the sum of all straight lengths and bend allowances within the documented validation tolerance.

The generator accepts already-calculated BA values. It does not duplicate or alter the calculation formulas. The caller should obtain BA from the existing deterministic calculation core.

## 6. Validation

Reject:
- non-finite coordinates, lengths, allowances, or angles;
- zero/negative straight lengths or bend allowances;
- wrong array counts/topology;
- angles outside (0, 180];
- unsupported units/schema versions;
- missing or duplicate IDs;
- zero-length segments;
- discontinuous segment endpoints;
- non-collinear path segments in V1;
- bend stations outside the developed path or with invalid zone ordering.

Validation reports errors and warnings separately and never mutates input. It does not certify manufacturing accuracy.

## 7. Determinism and provenance

Identical normalized source arrays and algorithm version must produce identical entity order, IDs, and coordinates. IDs should be stable semantic IDs derived from entity role and source index, not random values or timestamps.

The document retains the exact normalized source arrays used to generate it. A later increment may add process-profile revision/fingerprint tracking and explicit stale-state evaluation. Never silently overwrite user-edited geometry when source parameters change.

## 8. Reference tests

1. One 100 mm straight segment and no bends: path from (0,0) to (100,0).
2. Straight segments [40, 60], BA [3], angle [90]: total 103 mm; bend zone [40,43], station 41.5; all Y coordinates are zero.
3. Multiple bends: ordered straight and BA intervals are contiguous and sum to the existing flat-length result.
4. Directions up/down/unspecified do not alter developed-path coordinates.
5. Missing direction produces `unspecified`, not a guessed direction.
6. Segment/allowance/angle count mismatch: rejected.
7. NaN/Infinity, negative or zero segment/BA, invalid angle, duplicate IDs, unsupported unit, and discontinuity: rejected.
8. Identical input produces identical output.

These tests verify geometry construction, not production manufacturing accuracy.

## 9. Explicitly deferred

- Sheet width, closed cutting perimeter, offsets, holes, slots, reliefs, and trim allowances.
- Outside-dimension coordinate generation.
- Formed-part profile and 3D geometry.
- Drawing dimensions/annotations and SVG rendering.
- DXF serialization and CAM validation.
- Springback, collisions, bend sequencing, tooling simulation, and manufacturing tolerances.

No production cutting output should be enabled until closed contours, width, end conditions, and cutting-geometry validation are modeled.


## 10. Rectangular blank boundary — first extension

The first supported closed cutting boundary is a constant-width rectangle derived from a valid developed path. It is represented by a separate `FlatPatternBlank` model; it does not mutate or replace the open developed reference path.

- Width is an explicit positive finite input in millimetres.
- End treatment is explicit and currently limited to `square`; unsupported values are rejected.
- The contour consists of four connected edges in order: (0,0) → (L,0) → (L,W) → (0,W) → (0,0), where L is the developed-path total length and W is the declared blank width.
- Perimeter is `2 × (L + W)`.
- The contour validator checks finite coordinates, positive edge lengths, closure/continuity, unique IDs, perimeter consistency, and correspondence to source length and width.
- This model does not infer holes, slots, reliefs, corner radii, trim allowances, or non-square end treatments. It is a geometric V1 boundary, not yet a manufacturing-certified cutting profile.
- Bend lines and annotations remain separate entities and are not generated in this increment.


## 11. Layered flat-pattern drawing model — PR #27

The first drawing-data model combines the validated rectangular blank with the developed geometry while preserving semantic separation:

- `CUT_OUTER`: four boundary edges copied from the validated rectangular blank. These are the only cutting entities in this model.
- `BEND_ZONE`: one region per bend allowance, with X bounds equal to `zoneStart`/`zoneEnd` and Y bounds from 0 to the declared blank width. Angle and direction remain metadata.
- Bend-zone regions describe where BA is allocated in the developed length. They are not physical bend-axis/marking lines, not tool paths, and not cutting contours.
- The midpoint of a BA interval remains a semantic station only. Do not use it as a manufacturing bend-line position without an explicitly validated convention for the selected forming process.
- Dimensions, text, physical bend-axis lines, reliefs, holes, and other annotations are not yet represented.
- The model is data-only and framework-independent; it does not render SVG or export DXF.
- Validation checks the source geometry and blank, layer/entity IDs, source correspondence, bend-zone bounds/metadata, and copied outer edges.


## 12. Assumed physical bend-axis layer — PR #28

The drawing model adds a distinct `BEND_AXIS` layer under the user's explicit working assumption that a dashed line on the flat-pattern drawing represents the physical bend axis.

For the current V1 convention:

- One axis is generated for each source bend station.
- The axis is a transverse line spanning the blank width: `x = station`, `yStart = 0`, `yEnd = blank.width`.
- Since `station = (zoneStart + zoneEnd) / 2`, the axis is placed at the midpoint of the corresponding `BEND_ZONE`.
- The line carries bend index, angle, and direction metadata.
- The convention is serialized as `bend-zone-midpoint-assumption` so downstream consumers cannot mistake it for a tooling-calibrated coordinate.
- No inside radius is copied to the axis because the current source geometry does not carry a per-bend radius.

This is an explicit, provisional drawing convention. It does not prove that the actual machine contact line, punch centerline, or operator setup coordinate is at that location. A later process-specific strategy may replace the position calculation without changing the distinction between `BEND_ZONE` and `BEND_AXIS`.

### Cutting DXF boundary

DXF export is exclusively for metal cutting. The cutting DXF may contain only validated cutting vectors: outer contours, inner contours, and holes. It must exclude `BEND_ZONE`, `BEND_AXIS`, dimensions, text, annotations, and construction geometry. The bending drawing is a separate output and is not the cutting DXF.

### Current limitation against the supplied “Дно” drawing

The current source model is a single linear chain plus a constant-width rectangular blank. It cannot yet reproduce the reference part's stepped outer perimeter, internal window, distributed holes, or the multiple bend groups around different edges. PR #28 validates the axis convention only within the currently supported linear-chain model; it must not be presented as a reconstruction of that production drawing.
