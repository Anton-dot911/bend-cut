# Canonical 2D Geometry Model — V1 Design

**Status:** design baseline; geometry engine implementation has not started.  
**Units:** millimetres (mm).  
**Scope:** the existing linear-chain flat-pattern calculator only.

## 1. Purpose and boundary

The Geometry Engine converts explicitly defined engineering inputs into framework-independent 2D geometry. It is the single source for later SVG rendering, drawing annotations, and DXF serialization.

The engine must not depend on React, SVG, canvas, browser APIs, or DXF libraries. Rendering/export adapters consume the canonical model; they must not become the source of geometry truth.

V1 is deliberately narrower than a CAD system. It supports a flat, open developed path for the current linear-chain model. It does **not** yet generate a closed cutting perimeter: the current calculator has no sheet width, contour offsets, end treatment, holes, or relief definitions. A displayed path must therefore be labelled as a developed reference path, not a cutting profile or manufacturing drawing.

## 2. Coordinate system and units

- Cartesian 2D coordinates: X increases right; Y increases up.
- All canonical linear values are millimetres.
- Angles are stored in degrees for user-facing values and radians only inside trigonometric calculations.
- Positive path turning is counter-clockwise; negative path turning is clockwise.
- Coordinates are finite IEEE-754 numbers. No implicit unit conversion or rounding is performed in the domain layer.
- Serialization uses decimal JSON numbers. Display formatting and DXF precision are adapter concerns.

The initial generated path starts at (0, 0) and follows the ordered developed segments along +X for the first segment. Subsequent direction changes follow the signed bend-turn values. A bend's material rotation magnitude from the existing calculator is not sufficient to determine turn sign; V1 geometry generation must require an explicit direction (left / right) for each bend. It must never guess direction from the angle alone.

## 3. Canonical model

The initial model uses discriminated semantic entities with stable IDs.

```ts
type Point2D = { x: number; y: number };
type LengthUnit = "mm";

type LineSegment = {
  id: string;
  kind: "line";
  start: Point2D;
  end: Point2D;
};

type ArcSegment = {
  id: string;
  kind: "arc";
  center: Point2D;
  radius: number;
  startAngleRad: number;
  endAngleRad: number;
  clockwise: boolean;
};

type DevelopedPath = {
  id: string;
  kind: "developed-path";
  unit: LengthUnit;
  segments: Array<LineSegment | ArcSegment>;
  closed: false;
};

type BendLine = {
  id: string;
  kind: "bend-line";
  start: Point2D;
  end: Point2D;
  bendIndex: number;
  direction: "up" | "down";
  angleDeg: number;
};

type GeometryDocument = {
  schemaVersion: 1;
  id: string;
  unit: LengthUnit;
  entities: Array<DevelopedPath | BendLine>;
  provenance: GeometryProvenance;
  validation: GeometryValidationSummary;
};
```

This is a conceptual contract, not a committed TypeScript API. V1 only needs line segments and semantic bend-line records for the open developed path. Arc, circle, and general polyline support remain reserved until a concrete supported part topology requires them. Do not add unused primitives speculatively.

### Semantic separation

- Developed path: ordered geometry describing the flattened material path.
- Bend line: separate semantic entity carrying bend index, direction, and angle.
- Cutting contour: not supported in V1. It must be a separate future entity type, not inferred from the developed path.
- Dimensions, text, centerlines, and construction geometry: drawing-layer entities, not cutting geometry.

## 4. Mapping from calculation inputs

The existing tangent-to-tangent calculator provides ordered straight segment lengths, ordered bend angles, shared thickness, inside radius, and K-factor (or values supplied per bend at the core boundary), plus calculated bend allowance (BA) for each bend.

The outside-dimension calculator provides outside leg dimensions and bend deductions (BD), but it does not provide tangent-segment coordinates. V1 geometry generation must therefore support only the tangent-to-tangent input convention. Outside-dimension mapping is deferred until its coordinate construction and setback semantics are specified independently.

For a chain with N bends there must be exactly N+1 straight segments. Given explicit signed turns `turn[i]` in radians:

1. Set current point P = (0, 0), heading H = 0.
2. For each straight segment length L[i], compute Q = P + L[i] × (cos H, sin H). Add a line from P to Q; set P = Q.
3. If a bend follows, add a bend-line semantic record at the corresponding bend station using the defined cross-section/reference convention; update H = H + turn[i].
4. Continue with the next straight segment.

**Important:** the BA is already part of the developed flat length. The flat developed path does not draw the formed bend as an arc of radius R; doing so would mix formed geometry with flat geometry and double-count or misplace material length. Formed-part arc geometry belongs to a later formed-part model.

A bend line in a flat pattern normally spans the sheet width. Since width is not currently an input, V1 cannot create a full-width bend line. It may store a bend station as a point/normal marker or defer line construction until width is supplied. It must not fabricate a width.

## 5. Provenance and staleness

Every generated geometry document records:
- source calculation mode: tangent-to-tangent or outside-dimensions;
- exact normalized source inputs, including ordered dimensions and bend parameters;
- explicit signed bend directions when geometry generation requires them;
- process-profile ID and a non-sensitive profile revision/fingerprint when selected; otherwise manual;
- calculation/geometry schema versions;
- generation timestamp for audit only (not for deterministic geometry identity).

Geometry identity and coordinates must be deterministic for identical normalized inputs and algorithm version. Timestamps must not affect the geometry hash.

A generated geometry is current only while its source-input fingerprint, profile fingerprint, and algorithm version match. Otherwise it is stale. Never silently regenerate or overwrite user-edited geometry. Future edited geometry must retain a link to its source revision and explicitly distinguish generated entities from user edits.

## 6. Validation rules

The domain validator must reject:
- non-finite coordinates, lengths, radii, or angles;
- negative line lengths and zero-length line segments;
- missing or duplicate entity IDs within a document;
- unsupported schema versions or units;
- invalid bend indices or a bend count inconsistent with N+1 straight segments;
- missing explicit bend direction for coordinate generation;
- discontinuous ordered path segments beyond a documented numeric tolerance;
- a closed path when the V1 entity contract requires an open path.

It should report warnings separately from errors. Examples of warnings include very short segments or geometry that is mathematically valid but outside the supported manufacturing model. Validation must not mutate the input document.

Duplicate-geometry detection must use a documented tolerance and must not merge entities automatically. Floating-point tolerances are for validation only; they must not silently snap or rewrite coordinates.

## 7. Reference tests

The first implementation should include deterministic tests for:

1. One straight segment of 100 mm: start (0,0), end (100,0).
2. Two straight segments of 40 mm and 60 mm with a +90° signed turn: second segment ends at (40,60) within tolerance.
3. Same inputs with a -90° turn: second segment ends at (40,-60) within tolerance.
4. Zero bends: one segment is valid.
5. Segment count mismatch: rejected.
6. Missing direction, NaN/Infinity, negative length, zero-length segment, duplicate ID, and unsupported unit: rejected.
7. Identical normalized input and algorithm version: identical entity ordering and coordinates.
8. A changed source parameter or process-profile fingerprint: prior generated geometry becomes stale.

These are geometry-engine tests, not manufacturing-accuracy certification.

## 8. Explicitly deferred

- Closed cutting contours, sheet width, contour offsets, holes, slots, corner reliefs, and trim allowances.
- Outside-dimension coordinate generation.
- General-purpose arcs/circles/polylines until required by a validated topology.
- Formed-part geometry and 3D models.
- Springback, collisions, bend sequencing, tooling simulation, and manufacturing tolerances.
- Drawing dimensions/annotations, SVG rendering, DXF serialization, and CAM validation.

## 9. Implementation sequence

1. Add pure TypeScript geometry types and validation functions in src/geometry/.
2. Add deterministic tangent-chain coordinate generation requiring explicit bend directions.
3. Add unit tests using the reference cases above.
4. Keep the module independent of React and rendering.
5. Only after the core is reviewed and tested, connect it to the UI and drawing renderer.

No production cutting output should be enabled until a closed contour, width, end conditions, and cutting-geometry validation are explicitly modeled.
