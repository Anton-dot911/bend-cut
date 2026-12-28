# Canonical drawing document (V1)

## Purpose

Provide one versioned, millimetre-based document for a part's validated 2D contour geometry and its drawing-only information. This is a data model and validation boundary, not a UI editor or DXF exporter.

## Structure

- `contourSet`: one validated outer polygon and zero or more inner polygon contours.
- `cuttingGeometry`: separately generated cutting-only paths, with one `CUT_OUTER` and zero or more `CUT_INNER` paths.
- `drawingEntities`: non-cutting entities:
  - `bend-line`: explicit finite segment, direction, optional angle, and manual provenance;
  - `dimension`: measured endpoints, signed offset, and explicit display label;
  - `note`: position and text.

All coordinates and offsets are in millimetres. Polygon closure remains implicit. Lines must have non-zero length. IDs are unique across the document, contour set, contours, cutting payload, and drawing entities.

## Cutting separation invariant

The cutting payload contains only validated outer and inner contours. Bend lines, dimensions, and notes are stored in a separate `drawingEntities` collection and cannot be emitted by a cutting-only serializer that consumes `cuttingGeometry`.

## Validation and boundaries

The builder deep-copies supplied contour and drawing data and creates cutting geometry from the source contour set. The validator checks schema version, units, topology, source correspondence, entity geometry, provenance, and IDs. Invalid data is rejected; coordinates are never silently repaired.

V1 supports straight polygon contours and simple line/text drawing entities only. It does not provide arcs, circles, automatic dimension placement, dimension measurement formatting, text styles, drawing views, editor interactions, persistence migration, or DXF serialization. Those remain separate implementation tasks.
