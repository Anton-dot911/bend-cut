# Flat-pattern conversion from outside dimensions — V1

## Supported input convention

This model accepts a one-dimensional chain of outside leg dimensions connected by bends.

Each outside leg dimension is measured along the outside face:
- for an end leg, from the physical part end to the theoretical sharp intersection of the adjacent bend;
- for an intermediate leg, between the theoretical sharp intersections of its adjacent bends.

The theoretical sharp intersection is the intersection of the extended outside planar faces, not the tangent point and not the inside corner.

Topology requirement:

`outsideLegDimensions.length = bends.length + 1`

## Calculation

`flatLength = sum(outsideLegDimensions) - sum(BD for each bend)`

Each bend deduction is calculated as:

`BD = OSSB1 + OSSB2 - BA`

V1 uses the symmetric bend geometry implemented by `calculateBendGeometry`. Bend allowance, outside setback, and bend deduction depend on the supplied thickness, inside radius, bend angle, and K-factor. These parameters must represent the actual material, tooling, and forming process.

## Example

For outside leg dimensions of 40 mm and 60 mm, with one 90° bend using thickness 1.2 mm, inside radius 1.5 mm, and K-factor 0.35:

- BA ≈ 3.0159 mm
- outside setback on each side = 2.7 mm
- BD ≈ 2.3841 mm
- flat length ≈ 40 + 60 - 2.3841 = 97.6159 mm

## Explicit exclusions

This model does not accept:
- tangent-to-tangent straight lengths (use `calculateFlatPattern`);
- inside flange dimensions;
- overall dimensions whose endpoints are not the theoretical sharp intersections defined above;
- asymmetric bend setbacks;
- corner reliefs, trim allowances, springback compensation, bend sequence constraints, collisions, or manufacturing tolerances.

Do not mix this input convention with the tangent-to-tangent convention. The caller must select the correct calculation model explicitly.

The result is a geometric estimate, not a production-validated blank size. Validate bend parameters against the actual process and test bends before manufacturing.
