# Canonical part drawing model

## Purpose

Compose a validated part contour set, its cutting-only vector geometry, and independently supplied bend-axis features in one drawing model.

## Layer contract

- `CUT_OUTER`: one closed outer cutting path.
- `CUT_INNER`: zero or more closed inner cutting paths (holes/openings).
- `BEND_AXIS`: zero or more explicit bend-axis line features.

Cutting paths are copied from the validated cutting model. Bend-axis coordinates must be supplied explicitly and retain provenance (`manual` or `process` plus a source ID). The builder never derives bend locations from contour edges or vertices.

## Validation

- Validates drawing identity and mm units.
- Checks unique drawing/entity IDs.
- Checks bend-axis geometry, angle, direction, and provenance.
- Can verify contour-set identity and exact cutting-path correspondence against source models.

## Deliberate boundaries

This is a data composition model, not a drawing editor or DXF exporter. It does not calculate bend positions, infer bend lines from perimeter geometry, generate bend zones, add dimensions/annotations, or establish tooling-calibrated bend-axis offsets. No cutting export should include the `BEND_AXIS` layer.


## Runtime robustness update

`validatePartDrawing` and the underlying contour/cutting validators reject malformed runtime structures with validation errors. In particular, vertex collections and layer arrays are checked before topology or source-correspondence operations. The builder continues to throw when asked to compose invalid source geometry; the validator is the non-throwing inspection API.
