# Cutting geometry layer model

## Purpose

Convert a validated `PartContourSet` into cutting-only vector paths, preserving the supplied coordinates exactly. This is a separate model from bend annotations and the existing linear-chain rectangular blank.

## Layer contract

- `CUT_OUTER`: exactly one closed outer path.
- `CUT_INNER`: zero or more closed inner paths (holes/openings).
- Each path stores an ordered vertex list; the closing segment from the last vertex to the first is implicit.
- Units are millimetres.
- The source contour-set ID is retained for traceability.

No bend zones, bend axes, dimensions, text, annotations, or construction geometry are part of this model. This is the intended cutting-vector subset, not a DXF file.

## Validation

The builder accepts only a valid contour set. The output validator checks layer roles, closure semantics, finite coordinates, minimum vertex counts, unique IDs, and (when the source is supplied) exact source identity and vertex correspondence.

## Limitations

- Straight polygon edges only.
- One outer contour and zero or more strictly contained inner contours, according to Geometry Engine V2 topology rules.
- No arcs, circles, splines, relief generation, kerf compensation, nesting, or CNC toolpaths.
- This does not replace or mutate the existing `FlatPatternDrawing` model. Integration with bend layers requires a later explicit association model.
- No DXF serialization is implemented here.
