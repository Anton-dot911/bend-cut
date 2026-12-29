# Drawing Document Model

## Purpose
The canonical drawing document is the shared, versioned data contract for geometry, preview, local persistence, and future cutting export. Coordinates and dimensions use millimetres.

## V1
- `schemaVersion: 1`
- `contourSet`: one validated polygon outer contour and zero or more polygon inner openings.
- `cuttingGeometry`: polygon-only `CUT_OUTER` and `CUT_INNER`.
- `drawingEntities`: explicit bend lines, dimensions, and notes. These are never cutting entities.

## V2 — exact circular through-holes
- `schemaVersion: 2`
- Retains the V1 polygon `contourSet` and drawing-only entities.
- Adds `circularHoles`, each stored as an exact center point and positive radius.
- Uses V2 cutting geometry with `CUT_OUTER`, `CUT_INNER`, and `CUT_CIRCLES`.
- `CUT_CIRCLES` stores exact `id`, `center`, and `radius`; it does not contain tessellated vertices.
- Circle entities are checked against the outer contour, all polygon inner openings, and other circles. Touching and overlap are rejected.
- The cutting layer is checked for exact one-to-one correspondence with the document's source circular holes.

## Compatibility policy
V1 records remain V1 and are validated/read without migration. V2 is created explicitly through `buildDrawingDocumentV2`. Unsupported versions and malformed payloads are rejected. No silent conversion between V1 and V2 occurs.

## Separation of concerns
Only cutting layers represent material-removal geometry. Bend lines, dimensions, notes, annotations, centerlines, and construction geometry remain separate. SVG preview may draw a circle using an SVG circle element, but preview output is not the manufacturing source.
