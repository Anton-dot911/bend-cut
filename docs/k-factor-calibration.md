# K-factor calibration from a measured test blank — V1

## Purpose

This calculation estimates one effective K-factor from a controlled test part whose outside dimensions and final flat blank length are known.

It does not guess K from material names or thickness alone.

## Required measurements

- Outside leg dimensions measured to theoretical sharp intersections, using the convention in `outside-dimension-model.md`.
- Thickness for each bend.
- Inside radius for each bend.
- Material rotation angle for each bend.
- Actual measured flat blank length.
- All linear dimensions must use one consistent unit.

At least one bend is required. The current solver assumes all bends in the sample share one effective K-factor.

## Equation

For each bend:

`BD = 2 × OSSB - BA`

`BA = angleRad × (R + K × t)`

For the full chain:

`flatLength = sum(outsideDimensions) - 2 × sum(OSSB) + sum(angleRad × (R + K × t))`

Solving for K:

`K = (measuredFlatLength - sum(outsideDimensions) + 2×sum(OSSB) - sum(angleRad×R)) / sum(angleRad×t)`

The solver rejects results outside the supported interval [0, 1].

## Interpretation and limitations

The result is an effective process parameter for the tested material, thickness, tooling, and forming method. It is not a universal material constant.

Use a controlled test coupon and repeat measurements to assess repeatability. If different bends use different tooling, radii, materials, or process conditions, do not combine them under one shared K-factor. This V1 solver does not estimate inside radius, springback, or measurement uncertainty.

The result is a calibration input, not proof of production accuracy. Validate it against additional test parts before relying on it for production blanks.
