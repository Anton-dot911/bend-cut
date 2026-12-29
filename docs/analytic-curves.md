# Analytic curve geometry

## Scope
The analytic curve module introduces exact circle and circular-arc primitives in millimetres.

## Circle and arc primitives
- A circle is represented by center (x, y) and positive radius.
- An arc is represented by center, positive radius, start/end angles in degrees, and explicit clockwise/counter-clockwise direction.
- Angles are measured from the positive X axis. Equal start/end angles represent zero sweep; use a circle for a complete 360-degree contour.
- Arc length is calculated analytically as radius multiplied by sweep in radians.

## Preview tessellation
`sampleArcForPreview` produces points for display only. Those points are a visual approximation and must never replace the analytic arc in geometry, persistence, cutting output, or DXF/CAM serialization.

## Exact circular through-holes
DrawingDocument V2 now stores circular holes as exact center/radius entities. Validation checks:
- strict containment inside the polygon outer contour;
- no intersection with or containment inside polygonal inner openings;
- no overlap or touching between circular holes;
- unique IDs across the part and circular-hole entities.

The V2 cutting model exposes these as native `CUT_CIRCLES` records. It does not tessellate circles into polygons. The saved-document SVG preview uses SVG circle elements strictly for display.

## Integration boundary
Exact circular holes are integrated into DrawingDocument V2, local persistence, preview, and cutting geometry. Analytic arcs remain a geometry foundation only: connected arc/line contour segments, topology validation, persistence, and cutting export are not yet implemented. Existing V1 documents remain unchanged and are not silently migrated.
