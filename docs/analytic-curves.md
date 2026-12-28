# Analytic curve geometry

## Scope
The analytic curve module introduces exact circle and circular-arc primitives in millimetres. It also validates exact circular through-holes against a polygonal outer boundary.

## Circle
A circle is represented by its center (x, y) and positive radius. No polygon vertices are generated or stored for the circle.

## Arc
An arc is represented by center, positive radius, start/end angles in degrees, and explicit clockwise/counter-clockwise direction. Angles are measured from the positive X axis. Equal start and end angles represent a zero sweep and are rejected; use a circle entity for a complete 360-degree contour.

Arc length is calculated analytically as radius multiplied by sweep in radians.

## Preview tessellation
The sampleArcForPreview function produces points for display only. Those points are a visual approximation and must never replace the analytic arc in geometry, persistence, cutting output, or DXF/CAM serialization.

## Circular-hole validation
CircularHoleSet currently validates exact circular holes inside a polygonal outer boundary. It rejects non-finite centers and non-positive radii, holes outside or touching the outer boundary, overlapping or touching circular holes, and duplicate or missing entity IDs.

## Integration status
These primitives are an isolated geometry foundation. They are not yet embedded in DrawingDocument, IndexedDB persistence, SVG document preview, or CuttingGeometry. Existing polygon document schema and cutting output remain unchanged. A subsequent integration step must introduce a versioned document/cutting representation for analytic entities and preserve existing schema-version-1 records without silent migration.
