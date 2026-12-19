# Flat-pattern calculation model — V1

## Supported geometry

The first flat-pattern function supports a one-dimensional chain of straight legs connected by bends.

Inputs:
- `straightSegments`: lengths measured **between adjacent bend tangent points**;
- `bends`: bend parameters in the same order along the part.

Topology requirement:

`straightSegments.length = bends.length + 1`

## Calculation

`flatLength = sum(straightSegments) + sum(BA for each bend)`

Each bend allowance is calculated by the neutral-axis K-factor model documented in [bend-calculation-model.md](./bend-calculation-model.md).

## Important boundary

This function does **not** accept outside flange dimensions, overall dimensions, virtual sharp dimensions, or dimensions measured to theoretical intersections. Those require a separate dimension-conversion model using bend deductions/setbacks and a clearly specified dimension convention.

It also does not calculate corner reliefs, trim allowances, bend sequencing constraints, collisions, springback compensation, or manufacturing tolerances.

Do not enter outside leg dimensions as tangent-to-tangent lengths. Convert dimensions explicitly before calling this function.

## Example

For two tangent-to-tangent straight lengths of 40 mm and 60 mm, connected by one bend with BA = 3.0159 mm:

`flatLength = 40 + 60 + 3.0159 = 103.0159 mm`

The result is a geometric model value and is not production-validated until the bend parameters are calibrated for the actual material and process.
