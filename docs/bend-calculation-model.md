# Bend calculation model — V1

## Angle convention

`angleDeg` is the **material rotation angle** through the bend: the change in direction of the sheet. It is not the final included angle between the two finished flanges.

For example, a conventional right-angle bend uses a material rotation angle of 90°.

## Equations

All linear inputs and outputs must use one consistent unit system (normally millimetres).

- Bend allowance: `BA = (A × π / 180) × (R + K × T)`
- Outside setback for one bend: `OSSB = (R + T) × tan(A / 2)`, where A is expressed in radians in the tangent expression.
- Bend deduction for two outside setbacks: `BD = OSSB1 + OSSB2 − BA`
- For a symmetric bend: `BD = 2 × OSSB − BA`

Where:
- `A` — material rotation angle;
- `R` — inside bend radius;
- `T` — sheet thickness;
- `K` — neutral-axis factor;
- `BA` — bend allowance;
- `OSSB` — outside setback;
- `BD` — bend deduction.

## Applicability and limitations

1. The equations are geometric/model-based calculations, not a guarantee of the final manufactured dimensions.
2. The inside radius and K-factor must correspond to the actual material, thickness, tooling and forming method.
3. The current model assumes a constant inside radius and a single K-factor over the bend.
4. Setback geometry is undefined at a 180° material rotation; the setback function therefore accepts angles strictly between 0° and 180°.
5. No automatic K-factor, radius, springback or tooling inference is performed.
6. Production use requires comparison with a trusted reference calculation and measured test bends for the actual process.

## Reference check

For T = 1.2 mm, R = 1.5 mm, A = 90°, K = 0.35:

- BA ≈ 3.0159 mm
- OSSB = 2.7000 mm
- Symmetric BD ≈ 2.3841 mm

This is a mathematical regression case, not a claim that these process parameters are correct for a particular press brake or material.
