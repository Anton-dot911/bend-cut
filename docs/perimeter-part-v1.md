# Perimeter formed-part V1 contract

Source: src/core/perimeter-part.ts. This increment defines the contract, not a production generator.

## Geometry conventions
Cartesian XY base, +Z up, millimetres. Left/right act along X; bottom/top along Y. Origin is the lower-left corner of the straight tangent base after normalization. Base width and height use one explicit reference: tangent-to-tangent, or outside theoretical sharp intersections along the base face in each cross-section (free edge if disabled). Outside-sharp is not a generic bounding-box dimension. Initially allow outside-sharp only when all active bends face the same direction; mixed directions require tangent reference for the base. Each flange length is either straight tangent-to-free-edge length or length along its outside face from theoretical sharp intersection to free edge. Angle is material rotation from flat, not included angle; V1 supports 0 < angle <= 90 degrees only. Direction is relative to +Z, not traversal order. No hem or return flange. One bend per edge. Positive finite thickness, radius and dimensions; finite K in [0,1] consistent with existing core. Disabled edges carry no bend inputs. Reject missing/unknown references, directions, corner definitions and unsupported values.

## Development
Reuse calculateBendGeometry from src/core/bend.ts. BA = radians * (R + K*t); OSSB = (R+t)*tan(angle/2). Normalize outside-sharp base width by subtracting OSSB for each enabled left/right edge, height for bottom/top. Normalize outside-sharp flange length by subtracting its own OSSB. Reject nonpositive or nonfinite normalized values. Each extension from base tangent boundary = BA + straight flange length. Overall flat envelope is base plus extensions on opposite edges. No rounding or compensation.

## Corner convention
The initial supported relief is an open rectangular corner separation: for each corner shared by two enabled flanges require explicitly positive xClearance and yClearance. xClearance trims the horizontal-edge extension along X at that end; yClearance trims the vertical-edge extension along Y at that end. Both trims apply to the entire extension including bend zone; the base rectangle stays intact. The removed corner region is open to the perimeter, not an internal hole. This is a specific square-ended relief geometry, not a generic corner notch, radius or formed seam-gap dimension. Other corners require kind none and no trim. Reject trims whose combined lengths consume an edge, or unsupported geometry. This model does not certify bend-end stress, tear resistance, tooling accessibility or formed flange interference. Adjacent mixed-direction bends initially rejected pending validation. Real drawing may require a different explicit relief model; do not approximate silently.

## Drawing projection and ownership
Build one union boundary of base plus trimmed edge extensions using exact LINE entities; validate topology before constructing DrawingDocumentV3 via src/geometry/document.ts. Existing V3 drawing bend-line provenance is manual-only; do not mislabel generated lines as manual. Introduce explicit generated provenance before projecting bend lines. Proposed drawing-only axis convention is center of each developed BA strip, limited to trimmed flange span; not certified machine setup. The source model is authoritative; generated drawing is a snapshot. Source edits invalidate its projection until explicit recompute. Manual contour edits must be detached into a separate drawing, not overwritten by recompute. Existing V3 VALID status checks cutting/source correspondence only, not formed-part freshness. Define separate freshness at source wrapper before persistence; no migrations in this increment.

## Audit
src/core/bend.ts provides BA, OSSB and BD with rotation angle convention. src/core/outside-dimensions.ts computes total chain length only; it does not ensure positive individual tangent lengths. src/components/FlatPatternCalculator.tsx uses a single linear chain and shared bend parameters; outside mode currently does not produce geometry. src/geometry/index.ts exposes analytic topology and cutting builders. src/geometry/document.ts provides V3 builder and manual drawing-entity provenance. Existing calculator and saved documents must remain unchanged.

## Independent synthetic acceptance matrix
- No edges: tangent base 100 x 60 => envelope 100 x 60.
- One left edge: t=1, R=1, K=0.5, 90 degrees, tangent flange 20 => BA=2.356194490192345, extension=22.356194490192345; envelope 122.35619449019235 x 60.
- Same edge with outside-sharp base width 102 and flange 22 => identical tangent geometry.
- Four edges with identical above bends and tangent base 100 x 60 => envelope 144.7123889803847 x 104.71238898038469; positive explicit 1 mm trims at each corner, base intact.
- Four-edge outside-sharp base 104 x 64 and flanges 22 => same result.
- Asymmetric radii, angles and lengths: independently sum each extension; verify no cross-axis mixing.
- Up vs down with identical tangent parameters: same flat dimensions, different metadata.
- Invalid: missing relief, relief on inactive corner, exhausted span, nonfinite values, negative normalized length, K outside range, unsupported angle or mixed adjacent direction.
- Topology: simple connected boundary, no overlaps or self intersections, deterministic IDs; area equals base area plus sum of trimmed rectangular extension areas.
- Verify generated bend axis is drawing-only and no kerf offset exists.
- Verify source edits cause stale projection; no silent overwrite of manual geometry.
- Actual drawing comparison is a separate acceptance gate; synthetic results do not establish production readiness.
