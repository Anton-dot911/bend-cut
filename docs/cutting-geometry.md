# Cutting geometry layer model

## Purpose
Convert validated part geometry into cutting-only vector entities while preserving exact supplied geometry. This model is not a DXF file or CNC toolpath.

## V1 layer contract
- `CUT_OUTER`: exactly one closed polygon outer path.
- `CUT_INNER`: zero or more closed polygon inner paths.
- Polygon closure is implicit from last vertex to first.
- Units are millimetres.

## V2 layer contract
V2 retains the polygon layers and adds:
- `CUT_CIRCLES`: zero or more exact circular cutting entities, each defined by center and radius.
- Circle entities are not converted into polygon samples. Display tessellation must never enter this layer.
- The validator checks circle containment and clearance against the outer contour, polygon openings, and other circles, plus exact source correspondence.

## Exclusions
No bend zones, bend axes, dimensions, text, annotations, or construction geometry are part of cutting geometry. DXF export must consume only validated cutting layers and must preserve circles as native DXF CIRCLE entities when serialization is implemented.

## Limitations
- V1 supports straight polygon edges only.
- V2 adds exact circular holes; analytic arcs are not yet supported as connected contour segments.
- No relief generation, kerf compensation, nesting, DXF serialization, or CNC toolpaths are implemented.
