# Analytic Contour Segment Model — Design Contract

**Status:** staged implementation in progress. PR #45 adds exact segment primitives, endpoint derivation, pairwise intersection predicates, and per-contour connectivity/self-intersection validation. Cross-contour containment and DrawingDocument integration remain pending.

## 1. Purpose

Extend polygon-only contours with exact connected line and circular-arc segments. This is required for rounded corners, radiused transitions, and profiles that cannot be represented faithfully by straight polygon edges.

The model is framework-independent. SVG sampling is a display concern; cutting geometry and future DXF serialization must retain exact analytic entities.

## 2. Versioning and compatibility

- Keep `PartContourSet` V1 and all existing DrawingDocument V1/V2 records unchanged.
- Introduce a separately versioned analytic contour-set contract; do not reinterpret polygon vertices as arc segments.
- A future DrawingDocument version must explicitly reference the analytic contour set and its corresponding cutting payload.
- No automatic migration or lossy conversion is permitted.
- Until that document version is implemented, existing V1/V2 documents remain the only persisted production-document schemas.

## 3. Segment representation

A closed contour is an ordered list of connected segments. Supported segment kinds:

### Line segment
- Stable non-empty ID.
- Explicit finite start and end points in mm.
- Non-zero length.

### Circular arc segment
- Stable non-empty ID.
- Center, positive radius, start angle, end angle, and explicit `cw`/`ccw` direction.
- Angles are degrees measured from +X.
- Sweep is directional and strictly greater than zero and strictly less than 360 degrees.
- Start/end points are derived analytically from center, radius, and angles; they are not separately editable coordinates.
- Full circles remain explicit circle entities (center/radius), not zero-sweep or 360-degree arc records.

A contour has a stable ID and role (`outer` or `inner`). Segment order defines traversal order. Closure is implicit from the final segment endpoint to the first segment start point.

## 4. Connectivity and topology

Validation must reject, not repair:

- Empty contours, unsupported segment kinds, malformed values, non-finite coordinates, non-positive radii, and zero-length lines.
- Arc sweeps outside the permitted open interval (0°, 360°).
- Adjacent segment endpoint gaps greater than the documented geometric tolerance.
- Zero-length or duplicate IDs across the document's entity namespace.
- Self-intersections, non-adjacent segment touching, overlapping/coincident segments, and invalid contour nesting.
- Inner contours that touch, cross, or lie outside the outer contour; overlapping, touching, or nested inner openings.
- Arc/line and arc/arc intersection cases, including tangency and coincident-circle overlap.

Endpoint continuity is checked analytically. Coordinates are never snapped to close a contour. A tolerance is used only for predicates and reported validation; it must not mutate source geometry.

The first implementation stage provides exact pairwise intersection predicates for line-line, line-circle/arc, and circle-circle/arc pairs, including tangency and coincident-circle arc overlap. It validates each contour's connectivity and self-intersections. Cross-contour point-in-contour classification and nesting validation remain a separate required stage; they must account for curved segments (for example, a deterministic horizontal-ray crossing algorithm with explicit tangent-vertex handling). Polygonizing arcs and reusing polygon topology checks is not acceptable for manufacturing validation.

## 5. Cutting geometry contract

- Cutting geometry contains only validated material-removal contours.
- Each contour preserves its ordered exact line/arc segment sequence.
- Circular holes remain native exact circle entities.
- No tessellated preview points may enter cutting geometry.
- Bend lines, bend zones, dimensions, notes, text, centerlines, and construction entities remain excluded.
- The cutting validator must verify one-to-one correspondence with the source analytic contour set, including segment order, IDs, parameters, and contour roles.
- DXF serialization is a later increment. It must map lines to LINE, arcs to ARC with correct orientation/angles, and circles to CIRCLE, after compatibility tests in AutoCAD/CAM.

## 6. Preview behavior

The UI may sample arcs into points for SVG display. Sampling must:
- be deterministic for a given arc and preview tolerance;
- remain isolated from source and cutting data;
- never be persisted as manufacturing geometry;
- never be used for topology certification or DXF output.

## 7. Required test matrix

1. Connected line-only closed contour is accepted and geometrically equivalent to a polygon ring.
2. A quarter-circle arc connected to two lines is accepted with exact center/radius/angles retained.
3. CW and CCW arcs crossing 0° produce correct endpoints and sweep.
4. Endpoint gap just within tolerance is accepted without coordinate mutation; gap beyond tolerance is rejected.
5. Zero sweep, full-circle arc, negative radius, NaN/Infinity, and zero-length line are rejected.
6. Line-arc crossing and tangency are rejected for non-adjacent segments.
7. Arc-arc crossing, tangency, and coincident overlap are rejected.
8. Valid separated inner analytic contours are accepted; touching/crossing/nested openings are rejected.
9. Reversing segment order or changing a source arc parameter invalidates source-to-cutting correspondence.
10. Preview sampling does not alter serialized source or cutting geometry.
11. Existing DrawingDocument V1/V2 fixtures continue to validate and round-trip unchanged.

## 8. Implementation sequence

1. [x] Add analytic contour types and pure endpoint/intersection primitives.
2. [x] Add structural, connectivity, and self-intersection validation with deterministic tests.
3. [ ] Add cross-contour containment and nesting validation using exact curved-boundary predicates.
4. Add versioned cutting geometry preserving exact segment entities and source correspondence.
5. Add a new DrawingDocument version and IndexedDB read/write support without rewriting older records.
6. Add preview rendering using display-only sampling.
7. Only after geometry validation is stable, implement cutting-only DXF serialization and external CAD/CAM validation.

## 9. Explicit exclusions

This increment does not define bend reliefs, kerf compensation, nesting, toolpaths, CNC G-code, 3D formed geometry, or a full press-brake process model. Geometric validity does not by itself certify manufacturing feasibility.
