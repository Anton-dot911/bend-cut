# Analytic Cutting Geometry — Versioned Contract

**Status:** contract and runtime builder/validator implemented in PR #52; DrawingDocument V3 and IndexedDB persistence integration completed in PR #53.

## 1. Purpose and boundary

Define a lossless, versioned manufacturing-geometry payload for validated analytic contours. This payload is the sole geometry input permitted for future nominal cutting DXF export. It is not a toolpath and contains no machine compensation.

The canonical source remains the analytic contour set. Cutting geometry is a validated, immutable projection of that source, not an independently editable second geometry.

## 2. Versioning

- Introduce `AnalyticCuttingGeometryV1` independently of legacy polygon CuttingGeometry V1/V2.
- Do not reinterpret, migrate, or rewrite existing V1/V2 records.
- DrawingDocument V3 explicitly contains both the analytic source contour set and its matching cutting payload.
- Reject unknown versions, malformed records, duplicate IDs, and unsupported entity kinds.
- No silent repair, snapping, normalization, or fallback to preview tessellation.

## 3. Proposed data shape

```ts
type AnalyticCuttingGeometryV1 = {
  schemaVersion: 1;
  units: "mm";
  geometryKind: "nominal";
  sourceContourSetId: string;
  contours: Array<{
    id: string;
    role: "outer" | "inner";
    sourceContourId: string;
    segments: Array<
      | { id: string; sourceSegmentId: string; kind: "LINE";
          start: Point2D; end: Point2D }
      | { id: string; sourceSegmentId: string; kind: "ARC";
          center: Point2D; radius: number;
          startAngleDeg: number; endAngleDeg: number;
          direction: "cw" | "ccw" }
    >;
  }>;
  circles: Array<{
    id: string;
    sourceCircleId: string;
    center: Point2D;
    radius: number;
  }>;
};
```

The exact exported TypeScript names may follow repository conventions, but the semantic contract above is normative. `Point2D` uses finite millimetre coordinates. IDs are stable, non-empty, and unique within the document entity namespace.

## 4. Source correspondence and validation

A validator must receive both the analytic source contour set and the candidate cutting payload. It must verify:

1. Schema version, units, nominal geometry kind, and source-set identity.
2. Exact one-to-one contour correspondence: contour IDs, roles, source IDs, segment count, order, IDs, kinds, and all geometric parameters.
3. Exact circle correspondence: stable source IDs, centers, and radii.
4. Every source contour has already passed structural, connectivity, self-intersection, containment, and nesting validation.
5. No additional or missing contour, segment, or circle exists in the cutting payload.
6. No drawing-only entity can be represented by this schema.

Correspondence comparison must not use a geometric tolerance to accept altered source parameters. Tolerances belong only to the geometry predicates used by source validation; they must never mutate or canonicalize source data.

The builder should create the payload deterministically from validated source geometry. Consumers must still validate untrusted or persisted payloads rather than assuming builder provenance.

## 5. Geometry semantics

- All geometry is nominal part geometry, at 1:1 scale in mm.
- Lines remain exact LINE candidates; arcs remain exact circular ARC candidates; full circles remain exact CIRCLE candidates.
- Arc direction and angle convention must match the analytic contour contract: degrees from +X, explicit cw/ccw, directional sweep strictly between 0° and 360°.
- Do not tessellate arcs or circles for manufacturing geometry.
- Do not apply kerf compensation, offsets, lead-ins, lead-outs, or cutting-side selection.
- DXF export must not include bend lines, bend zones, dimensions, notes, text, centerlines, or construction geometry.

## 6. DXF mapping requirements (later phase)

- LINE → DXF LINE.
- ARC → DXF ARC with correct DXF angular orientation; implement and test the cw/ccw conversion explicitly.
- Circle → DXF CIRCLE.
- DXF header/unit metadata must declare millimetres and preserve nominal coordinates.
- Export must fail closed if source correspondence or topology validation fails.
- Compatibility with the selected DXF version must be verified in AutoCAD and at least one CAM importer before describing output as production-validated.

## 7. Required tests

- Valid line-only and mixed line/arc contours preserve IDs, order, and exact parameters.
- CW and CCW arcs, including sweeps crossing 0°, retain correct orientation.
- Exact circles remain circles and are not sampled.
- Missing, additional, reordered, or modified source entities invalidate correspondence.
- Altered contour role, source ID, units, or schema version is rejected.
- Invalid source topology prevents payload construction and export.
- Non-finite values, non-positive radii, duplicate IDs, and malformed segments are rejected.
- Drawing-only entities cannot leak into the cutting payload.
- Preview tessellation does not affect source or cutting payload serialization.
- Existing DrawingDocument V1/V2 fixtures and persistence round-trips remain unchanged.

## 8. Implementation order

1. Implement types and deterministic builder from validated analytic source contours.
2. Implement strict source-correspondence validator and unit tests.
3. [x] Add versioned cutting geometry to DrawingDocument V3 and persist it with the V3 document.
4. [x] Integrate the payload into DrawingDocument V3 and IndexedDB with V1/V2 compatibility tests.
5. [x] Add analytic preview, using tessellation strictly for display.
6. Implement cutting-only DXF serialization and external CAD/CAM validation.

## 9. Explicit exclusions

This contract does not implement toolpaths, kerf compensation, nesting, lead-in/lead-out, CNC G-code, bend sequencing, or manufacturing feasibility certification.
