# Bend-Cut

Bend-Cut is an engineering PWA in development for sheet-metal bending calculations and flat-pattern preparation. The initial product is deliberately narrower than a full CAD system: establish a reliable, traceable calculation workflow first, then expand.

## Engineering principles

- **Deterministic calculations are the numerical source of truth.** AI, if introduced later, may assist with explanations or workflow but must not invent or silently change engineering values.
- Keep user inputs, calculated values, reference values, assumptions, and empirically calibrated values distinguishable.
- Never present a universal K-factor or inside bend radius as production truth.
- Make calculation conventions, units, assumptions, and limitations explicit.
- Prefer small, testable increments over broad feature expansion.

## Current capabilities

### Calculation core

- Single-bend geometry and bend allowance (BA).
- Outside setback (OSSB) and bend deduction (BD).
- Multi-bend flat pattern from tangent-to-tangent straight segments.
- Flat pattern conversion from outside leg dimensions measured to theoretical sharp intersections.
- Effective K-factor calculation from measured test-bend data.
- Explicit sheet-metal process profiles, including material, thickness, tooling identifiers, forming method, inside radius, K-factor, parameter source, status, and optional calibration record.

### Local storage

- IndexedDB repository for process profiles.
- Operations: list, exact-ID get, save/upsert, delete.
- Profile validation before persistence.
- Data is local to the current browser/device. There is no cloud sync or backup.

### Current user interface

The current React UI is still a basic single-bend BA calculator with manually entered thickness, inside radius, angle, and K-factor. The calculation core and profile storage exist, but process-profile management and flat-pattern workflows have not yet been connected to the UI.

## Calculation conventions

- Bend angle is the material rotation angle through the bend, not the final included angle.
- Bend allowance: `BA = angleRad × (insideRadius + K × thickness)`.
- Outside setback: `OSSB = (insideRadius + thickness) × tan(angleRad / 2)`.
- Symmetric bend deduction: `BD = 2 × OSSB - BA`.
- Tangent-segment flat length: sum of straight tangent-to-tangent segments plus bend allowances.
- Outside-dimension flat length: sum of outside leg dimensions minus bend deductions.

Dimensions and angles must follow the convention documented for the corresponding calculation function. Do not mix tangent-to-tangent dimensions with outside dimensions to theoretical sharp intersections.

## Technology

- React 18 + TypeScript
- Vite
- SVG for 2D schematic visualization
- Vitest for tests
- IndexedDB for browser-local process-profile storage

## Development

```bash
npm install
npm run dev
npm test
npm run build
```

The commands above describe the project scripts; they are not a claim that tests or build have been run on the current repository state.

## Project documents

- [Plan](./Plan.md) — implementation roadmap and priorities.
- [State](./State.md) — verified project state and handoff notes.
- [Calculation model](./docs/bend-calculation-model.md)
- [Flat-pattern model](./docs/flat-pattern-model.md)
- [Outside-dimension model](./docs/outside-dimension-model.md)
- [K-factor calibration](./docs/k-factor-calibration.md)
- [Process profiles](./docs/process-profiles.md)
- [Local process-profile storage](./docs/process-profile-storage.md)

## Important production limitation

A mathematically valid result is not automatically a validated manufacturing result. Actual bend allowance depends on material and grade, thickness, tooling, die opening, forming method, and machine/process behavior. Validate process parameters with representative test bends and retain the calibration context. Do not use provisional assumptions as confirmed production settings.
