# General polygon contour model (Geometry Engine V2)

## Purpose

This module introduces a framework-independent polygon-ring model for arbitrary 2D sheet-metal part profiles. It is independent of the existing developed-path, bend-zone, bend-axis, and drawing-layer models.

## Data model

- `PartContourSet` is a schema-versioned, millimetre-based single-part profile.
- Exactly one `outer` contour defines the material boundary.
- Zero or more `inner` contours define openings/cutouts.
- A `PolygonContour` stores ordered vertices. The closing edge from the final vertex to the first is implicit; the first vertex must not be repeated.
- All coordinates are preserved; no normalization or silent modification occurs.
- Clockwise and counter-clockwise winding are both accepted and preserved.

## Validation

Checks include finite coordinates, minimum vertex count, duplicate closing vertices, zero-length edges, non-zero signed area, self-intersections, unique IDs, exactly one outer ring, strict hole containment, and hole-hole overlap/touch/containment.

A tolerance of 1e-9 mm is used only for geometric predicates; it does not move or round coordinates.

## Current boundaries

- Straight polygon edges only. Arcs, circles, splines, and bulges are not represented.
- One outer contour per part. Nested islands and multiple disconnected material regions are not supported.
- No bend association, bend allowance calculation, relief generation, dimensioning, editor, or DXF serialization.
- This model is not yet connected to `CUT_OUTER`; the existing rectangular blank and drawing model remain unchanged.
- Validation establishes polygon topology, not manufacturing suitability, minimum feature size, laser kerf, or process feasibility.

## Example

A stepped outer contour with a rectangular inner opening can be represented by one `outer` ring and one `inner` ring. The contour set can be validated without bend metadata or screen-rendering dependencies.


## Runtime robustness update

The public validators defensively check runtime object and array structure before topology operations. Null objects, missing/non-array vertex collections, and malformed cutting layers produce structured validation errors rather than uncaught exceptions. This is defensive validation, not a substitute for schema validation at persistence/import boundaries.
