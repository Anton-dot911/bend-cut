# Bend-feature association specification (proposal)

**Status:** design baseline only; no runtime model or manufacturing behavior is implemented by this document.

## 1. Purpose

Define how a bend operation belongs to a particular flat-pattern part without deriving its location from arbitrary perimeter edges or vertices. The model must support a future drawing editor and keep cutting geometry independent from bend information.

A bend is a manufacturing operation applied to a region of sheet material. It is not simply a line found on the part perimeter. The bend axis/marking line is one explicit geometric attribute of that operation.

## 2. Recommended domain model

Use a first-class `BendFeature` (or `BendOperation`) associated with a specific part geometry revision. Do not treat `BendAxisFeature` as the complete bend definition.

Conceptual fields:

- `id`: stable bend-feature identity.
- `partContourSetId`: identity of the part contour set to which this feature belongs.
- `sourceGeometryFingerprint`: deterministic fingerprint of the exact source contour geometry/revision used when the feature was created.
- `axis`: explicit finite 2D line segment in the part's flat-pattern coordinate system, in mm, with explicit start and end points.
- `angleDeg`: material rotation angle, using the existing project convention (not the final included angle).
- `direction`: up/down/unspecified, with its viewing/reference convention documented by the owning part/drawing coordinate frame.
- `insideRadius`: explicit value only when known; never inferred from a tooling catalog description.
- `allowance`: reference to the calculated bend allowance and its calculation input/source, or an explicitly recorded manual value. Do not duplicate a numeric value without its provenance.
- `processSource`: optional reference to the selected process profile/calibration revision. It is provenance, not a geometry generator unless an explicit later rule says so.
- `parameterStatus`: distinguish manual, calculated, assumed, and calibrated values.

The initial domain model should keep the bend operation independent from display-layer serialization. A drawing may render its axis as a `BEND_AXIS` entity, but the line is a view of the operation, not the operation itself.

## 3. Association strategy

For the current polygon model, associate the bend to the part through:

1. `partContourSetId`, and
2. a deterministic fingerprint of the exact contour geometry revision.

Store the axis coordinates explicitly in that same part coordinate frame. Do not infer the axis from contour vertices, edge orientation, polygon order, or a presumed midpoint of a bend-allowance zone.

Why not reference a polygon edge now: polygon edges currently have implicit identity (vertex order only), and there are no stable edge IDs. Referencing an array index would become fragile if vertices are inserted, reordered, or edited. Do not introduce edge references until the geometry model has stable edge identity and defined edit/migration semantics.

The fingerprint must be deterministic and sensitive to changes in contour identity, role, vertex order, coordinates, units, and schema version. It is a stale-source detector, not a substitute for geometric validation. The exact canonical serialization/hash algorithm is a later implementation decision and must be specified and tested before use.

## 4. Coordinate and axis semantics

- All geometry uses the owning part's local 2D coordinate frame, X right and Y up, in millimetres.
- The axis is a finite segment, not an infinite mathematical line.
- Both endpoints are explicit. The segment must not be synthesized from a contour edge.
- The axis must have non-zero length.
- Its endpoint/contour relationship must be validated by a future geometric rule. Do not assume every valid bend axis necessarily terminates on the outer perimeter: reliefs, notches, and interrupted bends require separate supported semantics.
- Bend direction is defined relative to a documented viewing side of the flat pattern. If that reference side is unknown, direction must be `unspecified`.
- The angle is the material rotation angle through the bend, consistent with the calculation core.

## 5. Geometry and process data ownership

Keep one authoritative source for each value:

| Value | Authoritative source |
|---|---|
| Flat-pattern contour | `PartContourSet` |
| Cutting paths | Derived from validated contours; coordinates preserved |
| Bend axis segment | Explicit `BendFeature.axis` coordinates |
| Bend angle/direction | Bend feature or explicit process operation input |
| Thickness/material | Selected process/part material context, with snapshot/provenance |
| Inside radius | Explicit bend/process input or calibrated record |
| Bend allowance | Existing deterministic calculation core, with its inputs and source retained |
| Tooling identity | Process profile/catalog reference; catalog description alone does not determine geometry |

A process profile is not a geometry source by itself. If a process profile or calibration changes, the feature must either retain its original parameter snapshot or be marked stale for explicit review. Never silently recalculate and move an existing axis.

## 6. Validation requirements for a future implementation

Validation should be layered and return structured errors:

### Identity and source validation
- Required, unique feature IDs.
- Referenced contour-set ID exists.
- Source fingerprint matches the current contour geometry; otherwise report stale association.
- Process/calibration references resolve when supplied, without rewriting missing IDs.

### Axis validation
- Finite numeric endpoints and non-zero segment length.
- Coordinates use mm and the owning part coordinate frame.
- No implicit endpoint generation or coordinate snapping.
- A later topology validator must define permitted intersections with outer contour, inner openings, and relief geometry. Until then, do not claim bend feasibility from simple line validity.

### Parameter validation
- Angle is finite and within the supported range.
- Direction belongs to the declared convention.
- Radius, thickness, K-factor, and allowance are positive/valid where required.
- Each calculated value retains the inputs and calculation method/version needed to reproduce it.
- Manual and assumed values remain distinguishable from calculated/calibrated values.

### Lifecycle validation
- Geometry edits invalidate the source fingerprint association.
- Process-profile/calibration changes trigger a stale-parameter state when they affect the bend feature's recorded inputs.
- Stale features remain visible for review but must not be silently treated as current manufacturing instructions.
- Re-association requires an explicit user action.

## 7. Cutting export boundary

Bend features are never cutting geometry.

The future cutting DXF serializer must consume only validated `CUT_OUTER` and `CUT_INNER` vectors (including holes/openings). It must exclude bend axes, bend zones, dimensions, text, annotations, and construction geometry. This boundary is independent of how bend features are stored or displayed.

## 8. Deliberately deferred decisions

Do not implement these until supported by a real part/process example:

- Stable polygon edge IDs and edge-to-bend references.
- Bend-region/face topology and material-side classification.
- Axis endpoint rules for reliefs, interrupted bends, and complex perimeter shapes.
- Multiple bend segments belonging to one operation.
- Bend sequence, collision checks, press-brake feasibility, springback, and compensation.
- Automatic derivation of axis offsets from punch/die geometry.
- DXF serialization and editor interactions.

## 9. Acceptance criteria for the specification

A future implementation based on this proposal must demonstrate:

1. A bend feature is explicitly attached to one exact part geometry revision.
2. Changing contour coordinates or vertex order makes the association stale rather than silently moving the bend.
3. Axis coordinates are explicit and never inferred from perimeter vertices.
4. Bend parameters retain their source/status and can be reproduced where calculated.
5. Process-profile changes do not silently mutate existing geometry.
6. Cutting geometry remains isolated from all bend and annotation entities.
7. Unsupported relief/interruption cases are rejected or explicitly marked unsupported, not guessed.

This document is a proposed design contract. It does not assert that the current application implements these fields, checks, or workflows.
